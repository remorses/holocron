'use client'

/**
 * Sidebar nav tree pieces: TocInline (flat heading list under active page),
 * NavPageLink, and NavGroupNode (recursive group renderer).
 */

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from '../link.tsx'
import { type NavGroup, type NavPage, type NavHeading, isNavPage, isNavGroup, hasVisibleSidebarEntries } from '../../navigation.ts'
import { notifyHeadingClick } from '../../hooks/use-active-toc.ts'
import { visibleSidebarHeadings, splitHighlightedText, type SearchState } from '../../lib/search.ts'
import { ChevronIcon } from '../markdown/icons.tsx'
import { ExpandableContainer } from '../markdown/expandable-container.tsx'
import { Icon, resolveIconColor } from '../icon.tsx'
import { cn } from '../../lib/css-vars.ts'
import { NavBadge, MethodBadge } from './nav-badge.tsx'

type SidebarTreeContextValue = {
  currentPageHref?: string
  expandedGroups: Set<string>
  onToggleGroup: (groupKey: string) => void
  activeHeadingId: string
  searchState: SearchState | null
  highlightedHref: string | null
  highlightedRef: React.RefObject<HTMLAnchorElement | null>
  /** When true, sidebar expand/collapse and hover transitions are enabled.
   *  Controlled by the presence of `sidebar-animate` class on `<html>`. */
  animate: boolean
}

const sidebarTreeContext = createContext<SidebarTreeContextValue | null>(null)

/**
 * Horizontal breathing room around a sidebar row's label, cancelled by an
 * equal negative inline margin so the text column is unchanged.
 *
 * Why not a `box-shadow` spread (what this replaced)? The scroll `<nav>` is
 * `overflow-y-auto`, which per spec also clips horizontally, and so does every
 * `ExpandableContainer` between the nav and a nested row. Anything painted
 * outside a row's border box — a shadow spread, the browser's focus ring —
 * gets its left rounded corners sliced flat at that clip edge. Real padding
 * keeps the whole pill inside the border box, which can never be clipped.
 *
 * `indent` is the nesting offset, added on top of the padding.
 */
function rowSpacing(indent?: string): React.CSSProperties {
  return {
    paddingInlineStart: indent
      ? `calc(var(--sidebar-row-padding-x) + ${indent})`
      : 'var(--sidebar-row-padding-x)',
    paddingInlineEnd: 'var(--sidebar-row-padding-x)',
    paddingBlock: 'var(--sidebar-row-padding-y)',
    marginInline: 'calc(-1 * var(--sidebar-row-padding-x))',
    borderRadius: 'var(--sidebar-link-radius)',
  }
}

/** Row spacing for flat sidebar rows that never nest — sidebar anchors and the
 *  "Search with AI chat" row in `side-nav.tsx`. */
export const sidebarRowSpacing = rowSpacing()

function HighlightedText({ text, query }: { text: string; query?: string }) {
  if (!query) return text
  const segments = splitHighlightedText({ text, query })
  if (segments.length === 1 && !segments[0]!.matched) return text
  return segments.map((segment, index) =>
    segment.matched ? (
      <mark key={index} className='search-match'>
        {segment.text}
      </mark>
    ) : (
      segment.text
    ),
  )
}

function useSidebarTreeContext(): SidebarTreeContextValue {
  const value = useContext(sidebarTreeContext)
  if (!value) {
    throw new Error('Sidebar tree context missing')
  }
  return value
}

/** Like `scrollIntoView({ block: 'nearest' })`, but scrolls only the closest
 *  scroll container. scrollIntoView also scrolls the window, which pushed the
 *  page title under the sticky header when a hero put the sidebar below the fold. */
export function scrollRowIntoView(el: HTMLElement) {
  const container = closestScrollContainer(el)
  if (!container) return
  const row = el.getBoundingClientRect()
  const box = container.getBoundingClientRect()
  const top = box.top + container.clientTop
  // clientHeight is rounded to whole pixels, the rect is not.
  const bottom = Math.min(box.bottom, top + container.clientHeight)
  // Round away from the row: scrollTop snaps to whole pixels and would leave a sliver hidden.
  if (row.top < top) container.scrollTop = Math.floor(container.scrollTop + row.top - top)
  else if (row.bottom > bottom) container.scrollTop = Math.ceil(container.scrollTop + row.bottom - bottom)
}

function closestScrollContainer(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node
  }
  return null
}

/** Module-level so the Link ref identity is stable. Inline arrows would
 *  re-attach every render and re-scroll the nav. Wait a frame so the nav
 *  has its real height; `scrollRowIntoView` is then a no-op when the row
 *  already fits. Skip hidden mobile nav. */
function revealActiveNavItem(el: HTMLAnchorElement | null) {
  if (!el) return
  requestAnimationFrame(() => {
    if (!el.isConnected) return
    const nav = el.closest('.slot-sidebar-nav')
    if (!(nav instanceof HTMLElement) || nav.clientHeight === 0) return
    scrollRowIntoView(el)
  })
}

export function SidebarTreeProvider({
  value,
  children,
}: {
  value: SidebarTreeContextValue
  children: React.ReactNode
}) {
  return <sidebarTreeContext.Provider value={value}>{children}</sidebarTreeContext.Provider>
}

/**
 * Max headings visible before collapsing with a "N more sections..." button.
 * When the active heading scrolls past this threshold, the list auto-expands.
 * Scrolling back above the threshold auto-collapses.
 */
const MAX_VISIBLE_HEADINGS = 20

/** Flat list of headings shown under the active page in the sidebar.
 *  Search shows matched headings only, never sibling sections.
 *  Includes a guide line and animated active indicator bar.
 *
 *  Collapsible behavior: when a page has more than MAX_VISIBLE_HEADINGS,
 *  only the first 15 are shown. A gradient fade + "N more sections..." button
 *  appear at the bottom. The list auto-expands when scroll reaches a hidden
 *  heading and auto-collapses when scrolling back to the visible range. */
function TocInline({
  headings,
  pageHref,
  labelIndent,
}: {
  headings: NavHeading[]
  pageHref: string
  labelIndent: string
}) {
  const { activeHeadingId, searchState, highlightedHref, highlightedRef, animate } = useSidebarTreeContext()
  const listRef = useRef<HTMLUListElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)
  const isSearchActive = searchState !== null
  const allVisibleHeadings = headings

  // --- Collapsible TOC state machine ---
  // manuallyExpanded: user clicked the "N more sections..." button
  // activeInHidden: scroll-based — activeHeadingId is beyond the visible threshold
  // isExpanded = manuallyExpanded || activeInHidden
  // Scrolling back to visible range resets manuallyExpanded too.
  const [manuallyExpanded, setManuallyExpanded] = useState(false)

  const needsCollapse = allVisibleHeadings.length > MAX_VISIBLE_HEADINGS && !isSearchActive
  const hiddenSlugs = useMemo(() => {
    if (!needsCollapse) return new Set<string>()
    return new Set(allVisibleHeadings.slice(MAX_VISIBLE_HEADINGS).map((h) => h.slug))
  }, [allVisibleHeadings, needsCollapse])

  const activeInHidden = needsCollapse && hiddenSlugs.has(activeHeadingId)
  const isExpanded = !needsCollapse || manuallyExpanded || activeInHidden

  // Auto-collapse: when the active heading moves back into the visible range,
  // reset manuallyExpanded so the list collapses. Done during render per
  // https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const prevActiveInHiddenRef = useRef(activeInHidden)
  if (prevActiveInHiddenRef.current && !activeInHidden) {
    setManuallyExpanded(false)
  }
  prevActiveInHiddenRef.current = activeInHidden

  const displayedHeadings = isExpanded
    ? allVisibleHeadings
    : allVisibleHeadings.slice(0, MAX_VISIBLE_HEADINGS)
  const hiddenCount = allVisibleHeadings.length - MAX_VISIBLE_HEADINGS

  // Single effect: position the active-heading indicator bar.
  useEffect(() => {
    const updateIndicator = () => {
      const list = listRef.current
      const indicator = indicatorRef.current
      if (!list || !indicator) return

        const activeLink = list.querySelector<HTMLElement>(`a[data-heading-id="${activeHeadingId}"]`)
      if (!activeLink) {
        indicator.style.opacity = '0'
        return
      }

      const listRect = list.getBoundingClientRect()
      const linkRect = activeLink.getBoundingClientRect()

      indicator.style.transform = `translateY(${linkRect.top - listRect.top}px)`
      indicator.style.height = `${linkRect.height}px`
      // Dim the indicator when search is filtering so it doesn't compete visually
      indicator.style.opacity = isSearchActive ? '0.3' : '1'
    }

    updateIndicator()

    const list = listRef.current
    if (!list) return
    const observer = new ResizeObserver(updateIndicator)
    observer.observe(list)
    return observer.disconnect.bind(observer)
  }, [activeHeadingId, isSearchActive])

  if (allVisibleHeadings.length === 0) return null

  return (
    <div
      className='relative mt-[calc(2em/14)] pl-[calc(2em/14)] pb-[calc(8em/14)]'
      style={{
        marginInlineStart: `max(0px, calc(${labelIndent} - var(--sidebar-icon-size) - calc(2em / 14)))`,
      }}
    >
      {/* Guide line */}
      <div
        aria-hidden
        className='pointer-events-none absolute rounded-full'
        style={{
          insetBlockStart: 'calc(2px)',// TODO why this? without it the line disappears. why?
          insetBlockEnd: 0,
          insetInlineStart: 0,
          width: '1.5px',
          backgroundColor: 'var(--border-subtle)',
        }}
      />
      {/* Active indicator bar */}
      <div
        ref={indicatorRef}
        aria-hidden
        className='pointer-events-none absolute rounded-full'
        style={{
          insetInlineStart: 0,
          width: '1.5px',
          backgroundColor: 'var(--sidebar-primary)',
          transition: animate ? 'transform 0.26s cubic-bezier(0.25, 0.46, 0.45, 0.94), height 0.26s cubic-bezier(0.25, 0.46, 0.45, 0.94), opacity 0.15s' : 'none',
          opacity: 0,
        }}
      />
      <div className='relative'>
        <ul
          ref={listRef}
          className='relative list-none m-0 p-0 flex flex-col gap-(--sidebar-leading-gap) pt-(--sidebar-leading-gap) pl-(--sidebar-icon-size) leading-[1.33] box-content'
          style={needsCollapse && !isExpanded ? {
            maskImage: 'linear-gradient(to bottom, black calc(100% - calc(80em / 14)), rgba(0,0,0,0.35))',
            WebkitMaskImage: 'linear-gradient(to bottom, black calc(100% - calc(80em / 14)), rgba(0,0,0,0.35))',
          } : undefined}
        >
          {displayedHeadings.map((heading) => {
            const isActive = heading.slug === activeHeadingId
            const headingHref = `${pageHref}#${heading.slug}`
            const isMatched = !isSearchActive || searchState.matchedHrefs.has(headingHref)
            const isHighlighted = highlightedHref === headingHref
            const isEmphasized = isSearchActive && isMatched
            return (
              <li key={heading.slug}>
                <Link
                  ref={isHighlighted ? highlightedRef : undefined}
                  href={headingHref}
                  data-active={isActive}
                  data-heading-id={heading.slug}
                  onClick={(e) => notifyHeadingClick(e)}
                  className='block leading-[1.43] no-underline hover:[background:var(--sidebar-hover-background)]'
                  style={{
                    ...rowSpacing(),
                    paddingBlock: 0, // keep TOC denser than page rows; do not inherit --sidebar-row-padding-y
                    color: isEmphasized ? 'var(--sidebar-primary)' : 'var(--sidebar-foreground)',
                    fontWeight: 400,
                    background: isHighlighted ? 'var(--accent)' : isActive ? 'var(--sidebar-active-background)' : undefined,
                  }}
                >
                  <HighlightedText text={heading.text} query={searchState?.query} />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
      {/* "N more sections..." button — shown when collapsed */}
      {needsCollapse && !isExpanded && hiddenCount > 0 && (
        <button
          type='button'
          onClick={() => setManuallyExpanded(true)}
          className='border-none bg-transparent cursor-pointer text-left hover:[background:var(--sidebar-hover-background)]'
          style={{
            ...rowSpacing(),
            paddingBlock: 'calc(2em / 14)',
            marginInlineStart: 'calc(var(--sidebar-icon-size) - var(--sidebar-row-padding-x))',
            marginTop: 'var(--sidebar-row-gap)',
            fontSize: 'calc(13em / 14)',
            fontWeight: 500,
            color: 'var(--muted-foreground)',
            fontFamily: 'var(--font-sans)',
          }}
        >
          Show {hiddenCount} more section{hiddenCount !== 1 ? 's' : ''}...
        </button>
      )}
    </div>
  )
}

function NavPageLink({
  page,
  depth,
}: {
  page: NavPage
  depth: number
}) {
  const { currentPageHref, searchState, highlightedHref, highlightedRef, animate } = useSidebarTreeContext()
  const frontmatter = page.frontmatter ?? {}
  if (frontmatter.hidden) return null

  // When search is active, only render pages that matched (directly or via a heading hit).
  if (searchState !== null && !searchState.visiblePages.has(page.href)) return null

  const isActive = page.href === currentPageHref
  const isSearchActive = searchState !== null
  const isMatched = !isSearchActive || searchState.matchedHrefs.has(page.href)
  const isDimmed = isSearchActive && !isMatched
  const isHighlighted = highlightedHref === page.href
  // Emphasize only active page or search-matched pages — without search,
  // only the current page gets --sidebar-primary; all others use --sidebar-foreground.
  const isEmphasized = isActive || (isSearchActive && isMatched)

  // Pages that render <TableOfContentsPanel /> already show their TOC in the
  // right aside — skip the inline sidebar heading list for those. Frontmatter
  // `sidebarToc` overrides in either direction. Search keeps showing headings
  // so matched heading results stay reachable.
  const tocSuppressed = frontmatter.sidebarToc === false
    || (frontmatter.sidebarToc !== true && page.hasTocPanel === true)

  const { headings: visibleHeadings, show: showToc } = visibleSidebarHeadings({
    headings: page.headings,
    pageHref: page.href,
    searchState,
    isActive,
    tocSuppressed,
  })

  // When a badge is present, truncate the title so the badge + title never overflow
  // the sidebar width. Without a badge, text wraps normally.
  const hasBadge = typeof frontmatter.api === 'string' || frontmatter.deprecated || (frontmatter.tag && typeof frontmatter.api !== 'string')
  const iconColor = page.icon ? resolveIconColor(frontmatter.iconColor) : undefined

  // --sidebar-active-background marks only the DEEPEST active item: when the
  // TOC is expanded under this page, the active heading inside it gets the
  // pill instead of the page link, so there is never a double pill.
  const showActivePill = isActive && !showToc

  return (
    <div className='flex flex-col'>
      <Link
        ref={isHighlighted ? highlightedRef : isActive ? revealActiveNavItem : undefined}
        href={page.href}
        aria-current={isActive ? 'page' : undefined}
        className={`group flex items-center gap-(--sidebar-leading-gap) no-underline ${!isDimmed ? 'hover:[background:var(--sidebar-hover-background)]' : ''}`}
        style={{
          ...rowSpacing(depth > 0 ? `${depth} * var(--sidebar-indent)` : undefined),
          opacity: isDimmed ? 0.7 : 1,
          color: isEmphasized ? 'var(--sidebar-primary)' : 'var(--sidebar-foreground)',
          transition: animate ? 'color 0.15s, opacity 0.15s ease' : 'none',
          background: isHighlighted ? 'var(--accent)' : showActivePill ? 'var(--sidebar-active-background)' : undefined,
        }}
      >
        {page.icon && (
          <span
            className={cn(
              'inline-flex shrink-0 self-start transition-[filter] duration-150',
              iconColor && !isActive && '[filter:saturate(0.7)]',
              iconColor && !isActive && 'group-hover:[filter:saturate(1)]',
            )}
            style={{ marginBlockStart: 'calc((1lh - var(--sidebar-icon-size)) / 2)' }}
          >
            <Icon icon={page.icon} size='var(--sidebar-icon-size)' color={iconColor} />
          </span>
        )}
        <span className={cn('font-medium', hasBadge && 'truncate min-w-0')}>
          <HighlightedText text={frontmatter.sidebarTitle ?? page.title} query={searchState?.query} />
        </span>
        <span className='ml-auto inline-flex items-center gap-1'>
          {typeof frontmatter.api === 'string' && <MethodBadge method={frontmatter.api.split(' ')[0]!} />}
          {frontmatter.deprecated && <NavBadge label='Deprecated' variant='deprecated' />}
          {frontmatter.tag && typeof frontmatter.api !== 'string' && <NavBadge label={String(frontmatter.tag)} color={frontmatter.tagColor ? String(frontmatter.tagColor) : undefined} />}
        </span>
      </Link>
      <ExpandableContainer open={showToc} animate={animate} sidebarRows>
        {/* Collapsed TOCs stay out of the DOM: every page's headings in SSR HTML
            were ~37% of the page. */}
        {showToc && (
          <TocInline
            headings={visibleHeadings}
            pageHref={page.href}
            labelIndent={`${depth + (page.icon ? 1 : 0)} * var(--sidebar-indent)`}
          />
        )}
      </ExpandableContainer>
    </div>
  )
}

export function NavGroupNode({
  group,
  depth,
  parentPath,
}: {
  group: NavGroup
  depth: number
  /** Ancestor group names joined by \0 — ensures unique keys even for duplicate group labels */
  parentPath: string
}) {
  const {
    currentPageHref,
    expandedGroups,
    onToggleGroup,
    searchState,
    highlightedHref,
    highlightedRef,
    animate,
  } = useSidebarTreeContext()
  // Prune groups with no visible entries (hidden: true, or all descendants hidden).
  if (!hasVisibleSidebarEntries(group)) return null

  const groupKey = parentPath ? `${parentPath}\0${group.group}` : group.group

  // When search is active, only render groups that are ancestors of matched entries.
  if (searchState !== null && !searchState.expandGroupKeys.has(groupKey)) return null

  const isSearchActive = searchState !== null
  const isGroupDimmed = isSearchActive
  const groupLabel = group.group.trim()

  const renderChildren = (childDepth: number) =>
    group.pages.map((entry) => {
      if (isNavPage(entry)) {
        return (
          <NavPageLink
            key={entry.href}
            page={entry}
            depth={childDepth}
          />
        )
      }
      if (isNavGroup(entry)) {
        return (
          <NavGroupNode
            key={entry.group}
            group={entry}
            depth={childDepth + 1}
            parentPath={groupKey}
          />
        )
      }
      return null
    })

  // Top-level groups without a root page stay as always-expanded section labels.
  if (depth === 0 && !group.root) {
    return (
      <div className='flex flex-col' style={{ gap: 'var(--sidebar-row-gap)' }}>
        {groupLabel && (
          <div
            className='cursor-default mb-[calc(2em/14)] flex items-center gap-(--sidebar-leading-gap)'
            style={{
              marginTop: 'var(--sidebar-group-margin-top)',
              opacity: isGroupDimmed ? 0.7 : 1,
              fontVariationSettings: '"wght" 550',
              fontSize: 'var(--type-nav-group-size)',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'var(--muted-foreground)',
              transition: animate ? 'opacity 0.15s ease' : 'none',
            }}
          >
            <HighlightedText text={groupLabel} query={searchState?.query} />
          </div>
        )}
        {renderChildren(0)}
      </div>
    )
  }

  // Groups with root pages render as folders at every depth. The label opens
  // the root page, while only the chevron expands or collapses the children.
  const folderDepth = Math.max(depth, 1)
  const rootHref = group.rootPage?.href ?? group.root
  const hasChildren = group.pages.length > 0
  const hasSearchVisibleChild = searchState === null || group.pages.some(function isSearchVisible(
    entry,
  ): boolean {
    if (isNavPage(entry)) return searchState.visiblePages.has(entry.href)
    if (entry.rootPage && searchState.visiblePages.has(entry.rootPage.href)) return true
    return entry.pages.some(isSearchVisible)
  })
  const hasExpandableChildren = hasChildren && hasSearchVisibleChild
  const isExpanded = hasExpandableChildren
    && (expandedGroups.has(groupKey) || (searchState?.expandGroupKeys.has(groupKey) ?? false))
  const isActive = rootHref === currentPageHref
  const isHighlighted = rootHref === highlightedHref
  const isRootMatched = Boolean(rootHref && searchState?.matchedHrefs.has(rootHref))
  const isDimmed = isSearchActive && !isRootMatched
  const isEmphasized = isActive || (isSearchActive && isRootMatched)
  // Group rows already list child pages. Only surface root-page headings
  // during search so a heading hit on the root remains reachable.
  const { headings: visibleHeadings, show: showToc } = visibleSidebarHeadings({
    headings: group.rootPage?.headings ?? [],
    pageHref: rootHref ?? '',
    searchState,
    isActive,
    tocSuppressed: true,
  })

  return (
    <div className='flex flex-col'>
      <div
        className={cn(
          'group flex items-center gap-(--sidebar-leading-gap)',
          !isDimmed && 'hover:[background:var(--sidebar-hover-background)]',
        )}
        style={{
          ...rowSpacing(folderDepth > 1 ? `${folderDepth - 1} * var(--sidebar-indent)` : undefined),
          marginBlockStart: depth === 0 ? 'var(--sidebar-group-margin-top)' : undefined,
          opacity: isDimmed ? 0.7 : 1,
          color: isEmphasized ? 'var(--sidebar-primary)' : 'var(--sidebar-foreground)',
          background: isHighlighted ? 'var(--accent)' : isActive ? 'var(--sidebar-active-background)' : undefined,
          transition: animate ? 'color 0.15s, opacity 0.15s ease' : 'none',
        }}
      >
        {rootHref ? (
          <>
            {hasExpandableChildren ? (
              <button
                type='button'
                onClick={() => onToggleGroup(groupKey)}
                aria-expanded={isExpanded}
                aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${groupLabel}`}
                className="relative flex shrink-0 items-center justify-center border-none bg-transparent p-0 cursor-pointer text-muted-foreground before:absolute before:-inset-1.5 before:content-['']"
                style={{ width: 'var(--sidebar-icon-size)', height: 'var(--sidebar-icon-size)' }}
              >
                <ChevronIcon expanded={isExpanded} animate={animate} />
              </button>
            ) : (
              <span
                aria-hidden
                className='shrink-0'
                style={{ width: 'var(--sidebar-icon-size)', height: 'var(--sidebar-icon-size)' }}
              />
            )}
            <Link
              ref={isHighlighted ? highlightedRef : isActive ? revealActiveNavItem : undefined}
              href={rootHref}
              aria-current={isActive ? 'page' : undefined}
              className='min-w-0 grow no-underline font-medium'
            >
              <HighlightedText text={groupLabel} query={searchState?.query} />
            </Link>
          </>
        ) : hasExpandableChildren ? (
          <button
            type='button'
            onClick={() => onToggleGroup(groupKey)}
            aria-expanded={isExpanded}
            className='flex min-w-0 grow items-center gap-(--sidebar-leading-gap) border-none bg-transparent p-0 cursor-pointer text-left font-medium'
          >
            <span
              className='flex shrink-0 items-center justify-center text-muted-foreground'
              style={{ width: 'var(--sidebar-icon-size)', height: 'var(--sidebar-icon-size)' }}
            >
              <ChevronIcon expanded={isExpanded} animate={animate} />
            </span>
            <HighlightedText text={groupLabel} query={searchState?.query} />
          </button>
        ) : (
          <span className='min-w-0 grow font-medium'>
            <HighlightedText text={groupLabel} query={searchState?.query} />
          </span>
        )}
      </div>
      {showToc && (
        <TocInline
          headings={visibleHeadings}
          pageHref={rootHref ?? ''}
          labelIndent={`${folderDepth} * var(--sidebar-indent)`}
        />
      )}
      <ExpandableContainer open={isExpanded} animate={animate} sidebarRows>
        {isExpanded && (
          /* `paddingTop` matches the row-gap rhythm so the first child sits
             exactly one row-gap under its group label. Closed subtrees stay
             out of the DOM, including their remote icon images. */
          <div className='flex flex-col' style={{ gap: 'var(--sidebar-row-gap)', paddingTop: 'var(--sidebar-row-gap)' }}>
            {renderChildren(folderDepth)}
          </div>
        )}
      </ExpandableContainer>
    </div>
  )
}
