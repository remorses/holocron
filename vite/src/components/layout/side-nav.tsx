'use client'

/**
 * SideNav — Agentation-style left sidebar.
 * Reads navigation from loader data and active page state from
 * `useHolocronData()` (per-request) and `useRouterState()`. Hosts the sidebar search input.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { router, useRouterState } from 'spiceflow/react'
import { Link } from '../link.tsx'
import { useActiveTocState } from '../../hooks/use-active-toc.ts'
import { getActiveGroups } from '../../navigation.ts'
import { loadSearchIndex, searchSidebar, buildFocusableHrefs, type SearchState } from '../../lib/search.ts'
import { useHolocronData } from '../../router.ts'
import { buildSearchEntries, buildSidebarAnchors, collectAncestorGroupKeys, collectDefaultExpandedKeys, resolveActiveNavigationTabs, type SidebarAnchor } from '../../site-data.ts'
import { SearchIcon } from '../markdown/icons.tsx'
import { Icon, resolveIconColor } from '../icon.tsx'
import { NavGroupNode, SidebarTreeProvider, scrollRowIntoView, sidebarRowSpacing } from './nav-tree.tsx'
import { setChatDrawerState } from '../../chat/chat-store.ts'
import { startNewChat } from '../../chat/chat-submit.ts'
import { navStore } from '../../lib/nav-store.ts'

const SEARCH_SHORTCUT_HINT = '/'

// Sidebar animation gate — animations are disabled by default, enabled only
// when `<html class="sidebar-animate">` is present. Uses a MutationObserver
// so toggling the class at runtime works (same pattern as dark mode detection).
const getSidebarAnimate = () => document.documentElement.classList.contains('sidebar-animate')
const getServerSidebarAnimate = () => false
function subscribeSidebarAnimate(cb: () => void) {
  const observer = new MutationObserver(cb)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

/**
 * Zero-prop sidebar — reads navigation from the root loader `site` object
 * and per-request state (currentPageHref, ancestorGroupKeys)
 * from the Spiceflow loader via `useHolocronData()`.
 */
export function SideNav() {
  const searchShortcutHint = SEARCH_SHORTCUT_HINT
  const sidebarAnimate = useSyncExternalStore(subscribeSidebarAnimate, getSidebarAnimate, getServerSidebarAnimate)
  const {
    site,
    currentPageHref,
    currentHeadings,
    ancestorGroupKeys,
  } = useHolocronData()
  const { pathname } = useRouterState()
  const effectiveCurrentPageHref = pathname || currentPageHref
  const siteConfig = site.config
  const searchEntries = useMemo(() => buildSearchEntries(site, effectiveCurrentPageHref), [effectiveCurrentPageHref, site])
  const sidebarAnchors = useMemo(() => buildSidebarAnchors(site), [site])

  // Active tab's groups. Derived from static nav + current href.
  const groups = useMemo(
    () => getActiveGroups(resolveActiveNavigationTabs(site, effectiveCurrentPageHref), effectiveCurrentPageHref ?? '/'),
    [effectiveCurrentPageHref, site],
  )
  const effectiveAncestorGroupKeys = useMemo(() => {
    if (!effectiveCurrentPageHref) return ancestorGroupKeys
    return collectAncestorGroupKeys(site, effectiveCurrentPageHref)
  }, [ancestorGroupKeys, effectiveCurrentPageHref, site])

  const headingIds = useMemo(() => currentHeadings.map((heading) => heading.slug), [currentHeadings])
  const fallbackId = headingIds[0] ?? ''
  const { activeId } = useActiveTocState({ fallbackId, headingIds })

  // Seed expanded-groups with:
  //  - Ancestors of the current page (always — ensures the current page is
  //    visible in the sidebar after deep-linking / SSR).
  //  - Groups that the config marks `expanded: true` by default.
  const defaultExpandedKeys = useMemo(
    () => collectDefaultExpandedKeys(groups),
    [groups],
  )
  const [expansionOverrides, setExpansionOverrides] = useState<{
    pageHref: string | undefined
    values: Map<string, boolean>
  }>({ pageHref: effectiveCurrentPageHref, values: new Map() })
  const effectiveExpandedGroups = useMemo(() => {
    const expanded = new Set([...defaultExpandedKeys, ...effectiveAncestorGroupKeys])
    if (expansionOverrides.pageHref !== effectiveCurrentPageHref) return expanded
    expansionOverrides.values.forEach((isExpanded, groupKey) => {
      if (isExpanded) expanded.add(groupKey)
      else expanded.delete(groupKey)
    })
    return expanded
  }, [defaultExpandedKeys, effectiveAncestorGroupKeys, effectiveCurrentPageHref, expansionOverrides])

  const toggleGroup = useCallback((groupKey: string) => {
    setExpansionOverrides((previous) => {
      const values = previous.pageHref === effectiveCurrentPageHref
        ? new Map(previous.values)
        : new Map<string, boolean>()
      values.set(groupKey, !effectiveExpandedGroups.has(groupKey))
      return { pageHref: effectiveCurrentPageHref, values }
    })
  }, [effectiveCurrentPageHref, effectiveExpandedGroups])

  // --- Search ---
  const [query, setQuery] = useState('')
  // null = no active search (show everything). Non-null = active filter.
  const [searchState, setSearchState] = useState<SearchState | null>(null)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  // The active-row highlight is only meaningful while the search input is
  // focused (arrow-key navigation). Without focus we must not paint it.
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const highlightedRef = useRef<HTMLAnchorElement>(null)

  // Focusable hrefs in document order — derived from the static entries list
  // so arrow-key cycling matches the rendered order.
  const focusableHrefs = useMemo(
    () => (searchState ? buildFocusableHrefs(searchState, searchEntries) : []),
    [searchState, searchEntries],
  )

  const highlightedHref: string | null = isSearchFocused ? (focusableHrefs[highlightedIndex] ?? null) : null

  // Latest typed query, so a slow first index load cannot apply a stale result.
  const latestQueryRef = useRef('')
  const handleQueryChange = useCallback(
    (value: string) => {
      setQuery(value)
      setHighlightedIndex(0)
      latestQueryRef.current = value
      if (!value.trim()) {
        setSearchState(null)
        return
      }
      loadSearchIndex(searchEntries).then(
        (index) => {
          if (latestQueryRef.current !== value) return
          setSearchState(searchSidebar({ index, query: value, entries: searchEntries }))
        },
        (error: unknown) => console.error('[holocron] failed to load sidebar search', error),
      )
    },
    [searchEntries],
  )

  // Global "/" hotkey to focus search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.target instanceof HTMLElement) {
        const tag = e.target.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return
      }
      e.preventDefault()
      searchInputRef.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const isSearchActive = searchState !== null
  const noResults = isSearchActive && focusableHrefs.length === 0
  const showSearchWithAi = isSearchActive && siteConfig.assistant.enabled

  const handleSearchWithAi = useCallback(() => {
    const q = query.trim()
    if (!q) return
    startNewChat()
    // Close mobile nav drawer so it does not cover the chat drawer
    // (both use z-index 200 portals). Harmless on desktop.
    navStore.setState({ navDrawerOpen: false })
    setChatDrawerState('open', {
      draftText: `search for ${JSON.stringify(q)}. find all relevant information and show links of relevant pages. be concise.`,
      pendingSubmit: true,
    })
  }, [query])

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleQueryChange('')
        searchInputRef.current?.blur()
        return
      }
      // No tree hits: Enter triggers the AI search action when available.
      if (e.key === 'Enter' && showSearchWithAi && query.trim() && focusableHrefs.length === 0) {
        e.preventDefault()
        handleSearchWithAi()
        return
      }
      if (!focusableHrefs.length) return
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        flushSync(() => {
          setHighlightedIndex((prev) => (prev + 1) % focusableHrefs.length)
        })
        if (highlightedRef.current) scrollRowIntoView(highlightedRef.current)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        flushSync(() => {
          setHighlightedIndex((prev) => (prev - 1 + focusableHrefs.length) % focusableHrefs.length)
        })
        if (highlightedRef.current) scrollRowIntoView(highlightedRef.current)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const href = focusableHrefs[highlightedIndex]
        if (href) {
          handleQueryChange('')
          searchInputRef.current?.blur()
          router.push(href)
        }
      }
    },
    [focusableHrefs, highlightedIndex, handleQueryChange, handleSearchWithAi, query, showSearchWithAi],
  )

  const sidebarTreeContext = useMemo(() => {
    return {
      currentPageHref: effectiveCurrentPageHref,
      expandedGroups: effectiveExpandedGroups,
      onToggleGroup: toggleGroup,
      activeHeadingId: activeId,
      searchState,
      highlightedHref,
      highlightedRef,
      animate: sidebarAnimate,
    }
  }, [activeId, effectiveCurrentPageHref, effectiveExpandedGroups, highlightedHref, searchState, sidebarAnimate, toggleGroup])

  return (
    <aside className='flex flex-col max-w-(--grid-nav-width) min-h-0 text-(length:--sidebar-font-size)'>
      {/* Search input — leading magnifier icon + "/" hotkey kbd on the right.
          No horizontal padding: the input's border box then starts and ends
          exactly where the nav rows' hover pills do. */}
      <div className='pb-(--sidebar-group-margin-top) flex items-center relative shrink-0'>
        <span
          aria-hidden='true'
          className='absolute left-[1em] pointer-events-none inline-flex items-center justify-center'
          style={{ color: 'var(--muted-foreground)' }}
        >
          <SearchIcon />
        </span>
        <input
          ref={searchInputRef}
          type='text'
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          onFocus={() => {
            setIsSearchFocused(true)
            // Warm Orama + the index before the first keystroke
            loadSearchIndex(searchEntries).catch(() => {})
          }}
          onBlur={() => setIsSearchFocused(false)}
          placeholder={siteConfig.search.prompt || 'Search...'}
          className={`w-full outline-none box-border search-input${query ? ' search-input-active' : ''}`}
          style={{
            paddingBlock: 'var(--sidebar-row-padding-y)',
            paddingInlineStart: 'calc(2em + var(--sidebar-leading-gap))',
            paddingInlineEnd: 'calc(34em / 14)',
            fontFamily: 'var(--font-sans)',
            fontWeight: 'var(--weight-prose)',
            color: 'var(--foreground)',
            background: 'transparent',
            letterSpacing: 'normal',
            lineHeight: 'var(--lh-prose)',
          }}
        />
        {query ? (
          <button
            type='button'
            onClick={() => {
              handleQueryChange('')
              searchInputRef.current?.focus()
            }}
            className='absolute right-[calc(10em/14)] flex items-center justify-center size-[calc(20em/14)] rounded-sm cursor-pointer border-none bg-transparent transition-colors'
            style={{ color: 'var(--muted-foreground)' }}
            aria-label='Clear search'
          >
            <svg width='12' height='12' viewBox='0 0 12 12' className='size-(--sidebar-icon-size)' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round'>
              <path d='M2 2l8 8M10 2l-8 8' />
            </svg>
          </button>
        ) : (
          <span
            aria-hidden='true'
            className='absolute right-[calc(10em/14)] pointer-events-none flex items-center gap-[calc(4em/14)]'
            style={{ color: 'var(--muted-foreground)' }}
          >
            <kbd
              style={{
                fontFamily: 'var(--font-sans)',
                fontSize: 'calc(12em / 14)',
                fontWeight: 500,
                lineHeight: 1.5,
                padding: '0 calc(5em / 14)',
                border: '1px solid var(--text-tertiary)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              {searchShortcutHint}
            </kbd>
          </span>
        )}
      </div>

      {/* Rows cancel their own `--sidebar-row-padding-x` with a negative inline
          margin, so the nav reserves exactly that much padding: a row's hover
          pill then sits flush with this element's horizontal clip edge and
          keeps all four rounded corners. Negative `margin-inline-end` pulls
           the nav edge back out so the reserved scrollbar gutter sits outside
           the aside instead of eating row width; padding stays symmetric so a
           pill ends flush against that gutter. */}
      <nav
        aria-label='Navigation'
        className='slot-sidebar-nav overflow-y-auto scrollbar-stable scrollbar-hover min-h-0 -mr-(--sidebar-row-padding-x) pb-[calc(24em/14)] flex flex-col gap-[calc(8em/14)]'
        style={{ paddingInline: 'var(--sidebar-row-padding-x)' }}
      >
        {showSearchWithAi && (
          <button
            type='button'
            onClick={handleSearchWithAi}
            className='group flex items-center gap-(--sidebar-leading-gap) no-underline w-full text-left cursor-pointer border-none bg-transparent hover:[background:var(--sidebar-hover-background)]'
            style={{
              ...sidebarRowSpacing,
              font: 'inherit',
              color: 'var(--sidebar-foreground)',
              transition: sidebarAnimate ? 'color 0.15s, opacity 0.15s ease' : 'none',
            }}
          >
            <span className='font-medium'>Search with AI chat</span>
            <span className='ml-auto opacity-50' aria-hidden='true'>→</span>
          </button>
        )}
        {/* Sidebar anchors — external links like GitHub, Discord, etc.
            Rendered above the nav groups, matching Mintlify's sidebar anchor placement. */}
        {sidebarAnchors.length > 0 && (
          <SidebarAnchors anchors={sidebarAnchors} />
        )}
        <SidebarTreeProvider value={sidebarTreeContext}>
          {noResults ? (
            <div
              className='px-[calc(4em/14)] py-[calc(16em/14)] text-center'
              style={{ color: 'var(--muted-foreground)' }}
            >
              No results for &ldquo;{query}&rdquo;
            </div>
          ) : (
            groups.map((group) => (
              <NavGroupNode
                key={group.group}
                group={group}
                depth={0}
                parentPath=''
              />
            ))
          )}
        </SidebarTreeProvider>
      </nav>
    </aside>
  )
}

/** Anchor links rendered at the top of the sidebar — external links like
 *  GitHub, Discord, npm, Changelog, etc. Each anchor has an icon inside a
 *  small rounded square, matching Mintlify's sidebar anchor placement. */
function SidebarAnchors({ anchors }: { anchors: SidebarAnchor[] }) {
  return (
    <div className='flex flex-col mt-[calc(8em/14)] mb-[calc(2em/14)]' style={{ gap: 'var(--sidebar-row-gap)' }}>
      {anchors.map((anchor) => {
        const isExternal = anchor.href.startsWith('http')
        return (
          <Link
            key={anchor.href}
            href={anchor.href}
            {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className='no-underline flex items-center gap-(--sidebar-leading-gap) hover:[background:var(--sidebar-hover-background)]'
            style={{
              ...sidebarRowSpacing,
              color: 'var(--sidebar-foreground)',
              fontVariationSettings: '"wght" 450',
              transition: 'color 0.15s',
            }}
          >
            <Icon icon={anchor.icon} size='var(--sidebar-icon-size)' color={resolveIconColor(anchor.iconColor)} />
            <span>{anchor.label}</span>
            {isExternal && <span className='ml-auto opacity-50'>↗</span>}
          </Link>
        )
      })}
    </div>
  )
}
