<script lang="ts">
  import { useI18n } from '$lib/i18n.svelte';
  const i18n = useI18n();
  const t = i18n.t;

  import {
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    ArrowDown,
    Check,
    Copy as CopyIcon,
    CopyPlus,
    Edit3,
    Eye,
    GripVertical,
    LayoutDashboard,
    ListChecks,
    LoaderCircle,
    MoreHorizontal,
    PenLine,
    Plus,
    Search,
    Trash2,
    X,
  } from '@lucide/svelte';
  import { onDestroy, tick } from 'svelte';
  import ContextMenu from '$lib/components/ContextMenu.svelte';
  import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
  import {
    contextMenuAtElement,
    contextMenuAtPointer,
    contextMenuReturnFocus,
    type ContextMenuInitialFocus,
    type ContextMenuPlacement,
  } from '$lib/context-menu';
  import { countMarkdownTasks } from '$lib/kanban-tasks';
  import { modalFocus } from '$lib/modal-focus';
  import type { KanbanBoardDto, KanbanBoardSummaryDto, KanbanCardDto, KanbanColumnDto } from '$lib/types';
  let confirmation = $state<ConfirmDialog>();
  let dialogConfirmation = $state<ConfirmDialog>();

  type KanbanMenuTarget =
    | {
        kind: 'board';
        item: KanbanBoardDto;
      }
    | {
        kind: 'board-tab';
        item: KanbanBoardSummaryDto;
        boardIndex: number;
      }
    | {
        kind: 'column';
        item: KanbanColumnDto;
        columnIndex: number;
      }
    | {
        kind: 'card';
        item: KanbanCardDto;
        columnIndex: number;
      };

  interface KanbanMenuCommon {
    placement: ContextMenuPlacement;
    returnFocus: HTMLElement;
    initialFocus: ContextMenuInitialFocus;
  }

  type KanbanMenuState =
    | (KanbanMenuCommon & {
        kind: 'board';
        item: KanbanBoardDto;
      })
    | (KanbanMenuCommon & {
        kind: 'board-tab';
        item: KanbanBoardSummaryDto;
        boardIndex: number;
      })
    | (KanbanMenuCommon & {
        kind: 'column';
        item: KanbanColumnDto;
        columnIndex: number;
      })
    | (KanbanMenuCommon & {
        kind: 'card';
        item: KanbanCardDto;
        columnIndex: number;
      });

  const boardColors = ['#5288e8', '#31a279', '#e69a2c', '#df6676', '#8b72d9', '#d65d9e'] as const;
  const boardColorNames = $derived(
    new Map<(typeof boardColors)[number], string>([
      ['#5288e8', t('Blue')],
      ['#31a279', t('Green')],
      ['#e69a2c', t('Amber')],
      ['#df6676', t('Coral')],
      ['#8b72d9', t('Violet')],
      ['#d65d9e', t('Pink')],
    ]),
  );

  let {
    initialBoards,
    activeBoardId,
    createRequest = 0,
    onCreateRequestHandled,
    onBoardsChange,
    onSelectBoard,
    onError,
    onSuccess,
  }: {
    initialBoards: KanbanBoardSummaryDto[];
    activeBoardId: string | null;
    createRequest?: number;
    onCreateRequestHandled?: () => void;
    onBoardsChange: (boards: KanbanBoardSummaryDto[]) => void;
    onSelectBoard: (id: string | null) => void;
    onError: (message: string) => void;
    onSuccess: (message: string) => void;
  } = $props();

  let boards = $state<KanbanBoardSummaryDto[]>([]);
  let boardsInitialized = $state(false);
  let board = $state<KanbanBoardDto | null>(null);
  let loadedBoardId = $state<string | null>(null);
  let loading = $state(false);
  let boardLoadError = $state('');
  let menu = $state<KanbanMenuState | null>(null);
  let boardDialogMode = $state<'create' | 'edit' | null>(null);
  let editingBoardTarget = $state<KanbanBoardSummaryDto | null>(null);
  let boardName = $state('');
  let boardColor = $state<(typeof boardColors)[number]>(boardColors[0]);
  let boardBusy = $state(false);
  let movingBoardId = $state<string | null>(null);
  let boardBaseline = $state({ name: '', color: '' });
  let boardError = $state('');
  let addingColumn = $state(false);
  let newColumnName = $state('');
  let editingColumnId = $state<string | null>(null);
  let editingColumnName = $state('');
  let columnBusy = $state(false);
  let movingColumnId = $state<string | null>(null);
  let columnError = $state('');
  let addingCardColumnId = $state<string | null>(null);
  let newCardTitle = $state('');
  let newCardError = $state('');
  let keepAddingCards = $state(false);
  let editingCard = $state<KanbanCardDto | null>(null);
  let cardTitle = $state('');
  let cardDescription = $state('');
  let cardColumnId = $state('');
  let cardDescMode = $state<'write' | 'preview'>('write');
  let cardPreviewHtml = $state('');
  let cardPreviewLoading = $state(false);
  let cardPreviewError = $state('');
  let cardPreviewRequestId = 0;
  let cardPreviewAbortController: AbortController | undefined;
  let addingCardBusy = $state(false);
  let cardDialogBusy = $state(false);
  let cardError = $state('');
  let busyCardId = $state<string | null>(null);
  let draggedCardId = $state<string | null>(null);
  let dragTargetColumnId = $state<string | null>(null);
  let dragTargetIndex = $state<number | null>(null);
  let draggedColumnId = $state<string | null>(null);
  let dragTargetColumnPosition = $state<number | null>(null);
  let columnsElement = $state<HTMLDivElement>();
  let canScrollLeft = $state(false);
  let canScrollRight = $state(false);
  let tabsCanScrollLeft = $state(false);
  let tabsCanScrollRight = $state(false);
  let filterQuery = $state('');
  const filterText = $derived(filterQuery.trim().toLocaleLowerCase(i18n.locale));
  const visibleColumns = $derived(
    board?.columns.map((column) => ({
      ...column,
      totalCount: column.cards.length,
      cards: column.cards.filter(
        (card) =>
          !filterText || `${card.title}\n${card.description}`.toLocaleLowerCase(i18n.locale).includes(filterText),
      ),
    })) ?? [],
  );
  const matchCount = $derived(visibleColumns.reduce((count, column) => count + column.cards.length, 0));
  const editingCardTasks = $derived(countMarkdownTasks(cardDescription));
  let dragScrollFrame = 0;
  let dragPointer = { x: 0, y: 0 };
  let handledCreateRequest = $state(0);
  let boardTabsElement = $state<HTMLDivElement | null>(null);
  let newColumnInput = $state<HTMLInputElement>();
  let newCardTextarea = $state<HTMLTextAreaElement>();
  let interactionBoardId: string | null | undefined = undefined;
  let addColumnGeneration = 0;
  let columnEditGeneration = 0;
  let addCardGeneration = 0;
  let boardRevision = 0;
  let boardRequestId = 0;
  let boardRequestBoardId: string | null = null;
  let boardAbortController: AbortController | undefined;

  function updateScrollBounds(): void {
    if (!columnsElement) return;
    canScrollLeft = columnsElement.scrollLeft > 2;
    canScrollRight = columnsElement.scrollLeft + columnsElement.clientWidth < columnsElement.scrollWidth - 2;
  }

  function updateTabScrollBounds(): void {
    if (!boardTabsElement) return;
    tabsCanScrollLeft = boardTabsElement.scrollLeft > 2;
    tabsCanScrollRight = boardTabsElement.scrollLeft + boardTabsElement.clientWidth < boardTabsElement.scrollWidth - 2;
  }

  function observeColumns(element: HTMLDivElement) {
    const observer = new ResizeObserver(updateScrollBounds);
    observer.observe(element);
    return { destroy: () => observer.disconnect() };
  }

  function observeTabs(element: HTMLDivElement) {
    const observer = new ResizeObserver(updateTabScrollBounds);
    observer.observe(element);
    return { destroy: () => observer.disconnect() };
  }

  $effect(() => {
    void board?.columns.length;
    void addingColumn;
    void tick().then(updateScrollBounds);
  });

  $effect(() => {
    void boards.length;
    void tick().then(updateTabScrollBounds);
  });

  function scrollColumns(direction: -1 | 1): void {
    if (!columnsElement) return;
    const column = columnsElement.querySelector<HTMLElement>('.kanban-column');
    const gap = parseFloat(getComputedStyle(columnsElement).columnGap) || 0;
    columnsElement.scrollBy({
      left: direction * ((column?.offsetWidth ?? 304) + gap),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  function handleColumnsKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || !columnsElement) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      scrollColumns(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      columnsElement.scrollLeft = event.key === 'Home' ? 0 : columnsElement.scrollWidth;
    }
  }

  function sizeCardInput(element: HTMLTextAreaElement): void {
    element.style.height = 'auto';
    element.style.height = `${Math.min(220, element.scrollHeight + 2)}px`;
  }

  $effect(() => {
    void newCardTitle;
    const input = newCardTextarea;
    if (input) void tick().then(() => sizeCardInput(input));
  });

  async function selectBoard(id: string): Promise<void> {
    if (id === activeBoardId || !(await canDiscard())) return;
    onSelectBoard(id);
    await tick();
    boardTabsElement?.querySelector<HTMLElement>(`[data-board-id="${CSS.escape(id)}"]`)?.focus();
  }

  $effect(() => {
    if (!boardsInitialized) {
      boards = [...initialBoards];
      boardsInitialized = true;
    }
  });

  $effect(() => {
    const id = activeBoardId;
    if (interactionBoardId !== id) {
      interactionBoardId = id;
      menu = null;
      addingColumn = false;
      newColumnName = '';
      editingColumnId = null;
      editingColumnName = '';
      addingCardColumnId = null;
      newCardTitle = '';
      newCardError = '';
      columnError = '';
      filterQuery = '';
      endDrag();
      addColumnGeneration += 1;
      columnEditGeneration += 1;
      addCardGeneration += 1;
    }
    if (!id) {
      boardAbortController?.abort();
      boardRequestId += 1;
      boardRequestBoardId = null;
      board = null;
      loadedBoardId = null;
      loading = false;
      boardLoadError = '';
      return;
    }
    if (loadedBoardId !== id) {
      loadedBoardId = id;
      void loadBoard(id);
    } else if (boardRequestBoardId && boardRequestBoardId !== id) {
      boardAbortController?.abort();
      boardRequestId += 1;
      boardRequestBoardId = null;
      loading = false;
    }
  });

  $effect(() => {
    if (createRequest === 0) {
      handledCreateRequest = 0;
    } else if (createRequest > handledCreateRequest) {
      handledCreateRequest = createRequest;
      onCreateRequestHandled?.();
      void openBoardDialog();
    }
  });

  $effect(() => {
    const id = activeBoardId;
    const tabs = boardTabsElement;
    if (!id || !tabs) return;

    const timeout = window.setTimeout(() => {
      const activeTab = [...tabs.querySelectorAll<HTMLElement>('[data-board-id]')].find(
        (item) => item.dataset.boardId === id,
      );
      activeTab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      updateTabScrollBounds();
    }, 0);

    return () => window.clearTimeout(timeout);
  });

  function setBoards(next: KanbanBoardSummaryDto[]): void {
    boards = next;
    onBoardsChange(next);
  }

  function toSummary(value: KanbanBoardDto): KanbanBoardSummaryDto {
    return {
      id: value.id,
      name: value.name,
      color: value.color,
      position: value.position,
      columnCount: value.columnCount,
      cardCount: value.cardCount,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    };
  }

  function syncBoard(value: KanbanBoardDto): void {
    boardRevision += 1;
    board = value;
    const summary = toSummary(value);
    const index = boards.findIndex((item) => item.id === value.id);
    if (index >= 0) setBoards(boards.map((item) => (item.id === value.id ? summary : item)));
    else setBoards([...boards, summary]);
  }

  function updateBoardSummary(id: string, update: (summary: KanbanBoardSummaryDto) => KanbanBoardSummaryDto): void {
    setBoards(boards.map((item) => (item.id === id ? update(item) : item)));
  }

  async function responseError(response: Response): Promise<string> {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    return body?.error ?? t('Request failed ({status})', { status: response.status });
  }

  function menuKey(target: KanbanMenuTarget | KanbanMenuState): string {
    return `${target.kind}:${target.item.id}`;
  }

  function showMenu(
    target: KanbanMenuTarget,
    placement: ContextMenuPlacement,
    returnFocus: HTMLElement,
    initialFocus: ContextMenuInitialFocus = 'first',
  ): void {
    menu = { ...target, placement, returnFocus, initialFocus } as KanbanMenuState;
  }

  function toggleMenuFromButton(event: MouseEvent, target: KanbanMenuTarget): void {
    const button = event.currentTarget;
    if (!(button instanceof HTMLElement)) return;
    if (menu && menuKey(menu) === menuKey(target)) {
      menu = null;
      return;
    }
    showMenu(target, contextMenuAtElement(button), button);
  }

  function openMenuFromKeyboard(event: KeyboardEvent, target: KanbanMenuTarget): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const button = event.currentTarget;
    if (!(button instanceof HTMLElement)) return;
    showMenu(target, contextMenuAtElement(button), button, event.key === 'ArrowUp' ? 'last' : 'first');
  }

  function openItemContextMenu(event: MouseEvent, target: KanbanMenuTarget): void {
    const surface = event.currentTarget;
    const eventTarget = event.target;
    if (!(surface instanceof HTMLElement) || !(eventTarget instanceof Element)) return;

    event.stopPropagation();
    const selection = window.getSelection()?.toString();
    const keepsNativeMenu = eventTarget.closest('a, input, textarea, select');
    if (selection || keepsNativeMenu) return;

    event.preventDefault();
    const menuButton =
      target.kind === 'board-tab'
        ? surface
        : target.kind === 'board'
          ? (surface.querySelector<HTMLElement>(':scope > .menu-wrap > button') ?? surface)
          : target.kind === 'column'
            ? (surface.querySelector<HTMLElement>(':scope > header .menu-wrap > button') ?? surface)
            : (surface.querySelector<HTMLElement>(':scope .kanban-card-topline .menu-wrap > button') ?? surface);
    showMenu(target, contextMenuAtPointer(event, surface), contextMenuReturnFocus(menuButton));
  }

  function openCurrentBoardContextMenu(event: MouseEvent): void {
    if (board) openItemContextMenu(event, { kind: 'board', item: board });
  }

  function toggleCurrentBoardMenu(event: MouseEvent): void {
    if (board) toggleMenuFromButton(event, { kind: 'board', item: board });
  }

  function openCurrentBoardMenuFromKeyboard(event: KeyboardEvent): void {
    if (board) openMenuFromKeyboard(event, { kind: 'board', item: board });
  }

  function openBoardFromMenu(): void {
    if (menu?.kind !== 'board-tab') return;
    const id = menu.item.id;
    menu = null;
    void selectBoard(id);
  }

  async function copyBoardNameFromMenu(): Promise<void> {
    if (menu?.kind !== 'board-tab') return;
    const name = menu.item.name;
    menu = null;
    try {
      await navigator.clipboard.writeText(name);
      onSuccess(t('Board name copied'));
    } catch {
      onError(t('Could not copy board name'));
    }
  }

  function editBoardFromMenu(): void {
    if (menu?.kind === 'board' || menu?.kind === 'board-tab') {
      void openBoardDialog(menu.item);
    }
  }

  function deleteBoardFromMenu(): void {
    if (menu?.kind === 'board' || menu?.kind === 'board-tab') {
      const target = menu.item;
      menu = null;
      void deleteBoard(target);
    }
  }

  function moveBoardFromMenu(direction: -1 | 1): void {
    if (menu?.kind !== 'board-tab') return;
    const target = menu.item;
    const nextPosition = menu.boardIndex + direction;
    menu = null;
    void moveBoard(target, nextPosition);
  }

  function canMoveMenuBoard(direction: -1 | 1): boolean {
    if (menu?.kind !== 'board-tab' || movingBoardId) return false;
    const nextIndex = menu.boardIndex + direction;
    return nextIndex >= 0 && nextIndex < boards.length;
  }

  function addCardFromMenu(): void {
    if (menu?.kind === 'column') void openAddCard(menu.item.id);
  }

  function renameColumnFromMenu(): void {
    if (menu?.kind === 'column') void startColumnEdit(menu.item);
  }

  function canMoveMenuColumn(direction: -1 | 1): boolean {
    if (menu?.kind !== 'column' || !board || movingColumnId || columnBusy) return false;
    const nextIndex = menu.columnIndex + direction;
    return nextIndex >= 0 && nextIndex < board.columns.length;
  }

  function moveColumnFromMenu(direction: -1 | 1): void {
    if (menu?.kind !== 'column') return;
    const column = menu.item;
    const targetPosition = menu.columnIndex + direction;
    menu = null;
    void moveColumn(column, targetPosition);
  }

  function deleteColumnFromMenu(): void {
    if (menu?.kind !== 'column') return;
    const column = menu.item;
    menu = null;
    void deleteColumn(column);
  }

  function moveCardFromMenu(direction: -1 | 1): void {
    if (menu?.kind === 'card') moveSideways(menu.item, direction);
  }

  function editCardFromMenu(): void {
    if (menu?.kind === 'card') openCardDialog(menu.item);
  }

  function duplicateCardFromMenu(): void {
    if (menu?.kind !== 'card') return;
    const card = menu.item;
    menu = null;
    void duplicateCard(card);
  }

  async function copyCardFromMenu(): Promise<void> {
    if (menu?.kind !== 'card') return;
    const card = menu.item;
    menu = null;
    const text = card.description ? `# ${card.title}\n\n${card.description}` : card.title;
    try {
      await navigator.clipboard.writeText(text);
      onSuccess(t('Card copied'));
    } catch {
      onError(t('Could not copy card'));
    }
  }

  function deleteCardFromMenu(): void {
    if (menu?.kind !== 'card') return;
    const card = menu.item;
    menu = null;
    void deleteCard(card);
  }

  function canMoveMenuCard(direction: -1 | 1): boolean {
    if (menu?.kind !== 'card' || !board || busyCardId) return false;
    const targetIndex = menu.columnIndex + direction;
    return targetIndex >= 0 && targetIndex < board.columns.length;
  }

  async function loadBoard(id: string, showLoading = true): Promise<boolean> {
    boardAbortController?.abort();
    const controller = new AbortController();
    const requestId = ++boardRequestId;
    boardAbortController = controller;
    boardRequestBoardId = id;
    loading = showLoading;
    boardLoadError = '';
    try {
      const response = await fetch(`/api/kanban/boards/${id}`, { signal: controller.signal });
      if (!response.ok) throw new Error(await responseError(response));
      if (requestId !== boardRequestId || activeBoardId !== id) return false;
      syncBoard((await response.json()) as KanbanBoardDto);
      return true;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return false;
      if (requestId === boardRequestId && activeBoardId === id) {
        boardLoadError = error instanceof Error ? error.message : t('Could not load board');
        onError(boardLoadError);
      }
      return false;
    } finally {
      if (requestId === boardRequestId) {
        loading = false;
        boardAbortController = undefined;
        boardRequestBoardId = null;
      }
    }
  }

  function cancelCardPreview(): void {
    cardPreviewRequestId += 1;
    cardPreviewAbortController?.abort();
    cardPreviewAbortController = undefined;
    cardPreviewLoading = false;
  }

  async function renderCardPreview(): Promise<void> {
    cardPreviewAbortController?.abort();
    const requestId = ++cardPreviewRequestId;
    cardDescMode = 'preview';
    cardPreviewError = '';
    cardPreviewHtml = '';
    if (!cardDescription.trim()) {
      cardPreviewLoading = false;
      return;
    }
    const contentSnapshot = cardDescription;
    const controller = new AbortController();
    cardPreviewAbortController = controller;
    cardPreviewLoading = true;
    try {
      const response = await fetch('/api/markdown', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: contentSnapshot }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(await responseError(response));
      const { html } = (await response.json()) as { html: string };
      if (requestId === cardPreviewRequestId && cardDescMode === 'preview') cardPreviewHtml = html;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      if (requestId === cardPreviewRequestId) {
        cardPreviewError = error instanceof Error ? error.message : t('Could not render preview');
      }
    } finally {
      if (requestId === cardPreviewRequestId) {
        cardPreviewLoading = false;
        cardPreviewAbortController = undefined;
      }
    }
  }

  onDestroy(() => {
    boardAbortController?.abort();
    cancelCardPreview();
    if (dragScrollFrame) cancelAnimationFrame(dragScrollFrame);
  });

  const cardDirty = $derived(
    Boolean(
      editingCard &&
      (cardTitle !== editingCard.title ||
        cardDescription !== editingCard.description ||
        cardColumnId !== editingCard.columnId),
    ),
  );
  const boardDirty = $derived(
    Boolean(boardDialogMode && (boardName !== boardBaseline.name || boardColor !== boardBaseline.color)),
  );

  export function hasUnsavedChanges(): boolean {
    return Boolean(
      newCardTitle.trim() ||
      newColumnName.trim() ||
      (editingColumnId && editingColumnName !== board?.columns.find((column) => column.id === editingColumnId)?.name) ||
      cardDirty ||
      boardDirty ||
      addingCardBusy ||
      columnBusy ||
      cardDialogBusy ||
      boardBusy ||
      Boolean(movingBoardId) ||
      Boolean(movingColumnId),
    );
  }

  async function confirmDiscard(): Promise<boolean> {
    return (
      (await (dialogConfirmation ?? confirmation)?.ask(
        t('Discard unsaved changes?'),
        t('Your changes have not been saved.'),
        t('Discard changes'),
      )) ?? false
    );
  }

  export async function canDiscard(): Promise<boolean> {
    if (addingCardBusy || columnBusy || cardDialogBusy || boardBusy || movingBoardId || movingColumnId) return false;
    return !hasUnsavedChanges() || (await confirmDiscard());
  }

  async function openBoardDialog(value?: KanbanBoardSummaryDto): Promise<void> {
    if (!value) {
      if (!(await canDiscard())) return;
      closeAddCard(false);
      addingColumn = false;
      newColumnName = '';
      editingColumnId = null;
    }
    menu = null;
    editingBoardTarget = value ?? null;
    boardDialogMode = value ? 'edit' : 'create';
    boardName = value?.name ?? '';
    const nextColor = value?.color as (typeof boardColors)[number] | undefined;
    boardColor = nextColor && boardColors.includes(nextColor) ? nextColor : boardColors[0];
    boardBaseline = { name: boardName, color: boardColor };
    boardError = '';
  }

  async function closeBoardDialog(): Promise<void> {
    if (boardBusy) return;
    if (boardDirty && !(await confirmDiscard())) return;
    boardDialogMode = null;
    editingBoardTarget = null;
    boardName = '';
  }

  async function saveBoard(): Promise<void> {
    const name = boardName.trim();
    if (!name || boardBusy) return;
    boardBusy = true;
    boardError = '';
    try {
      const target = boardDialogMode === 'edit' ? (editingBoardTarget ?? board) : null;
      const response = await fetch(target ? `/api/kanban/boards/${target.id}` : '/api/kanban/boards', {
        method: target ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, color: boardColor }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const saved = (await response.json()) as KanbanBoardDto;
      if (!target || activeBoardId === saved.id) {
        syncBoard(saved);
        loadedBoardId = saved.id;
        onSelectBoard(saved.id);
      } else {
        updateBoardSummary(saved.id, () => toSummary(saved));
      }
      boardDialogMode = null;
      editingBoardTarget = null;
      onSuccess(target ? t('Board updated') : t('Board created'));
    } catch (error) {
      boardError = error instanceof Error ? error.message : t('Could not save board');
    } finally {
      boardBusy = false;
    }
  }

  async function moveBoard(target: KanbanBoardSummaryDto, targetPosition: number): Promise<void> {
    if (movingBoardId) return;
    const currentIndex = boards.findIndex((item) => item.id === target.id);
    if (currentIndex < 0 || targetPosition < 0 || targetPosition >= boards.length || currentIndex === targetPosition)
      return;

    const previous = boards;
    const next = [...boards];
    const [moved] = next.splice(currentIndex, 1);
    next.splice(targetPosition, 0, moved);
    const reindexed = next.map((item, position) => ({ ...item, position }));
    movingBoardId = target.id;
    setBoards(reindexed);
    if (board?.id === target.id) board = { ...board, position: targetPosition };

    try {
      const response = await fetch(`/api/kanban/boards/${target.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ position: targetPosition }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const updated = (await response.json()) as KanbanBoardDto;
      if (board?.id === updated.id) board = { ...board, position: updated.position, updatedAt: updated.updatedAt };
      updateBoardSummary(updated.id, (summary) => ({ ...summary, updatedAt: updated.updatedAt }));
      await tick();
      boardTabsElement?.querySelector<HTMLElement>(`[data-board-id="${CSS.escape(target.id)}"]`)?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
      updateTabScrollBounds();
    } catch (error) {
      setBoards(previous);
      if (board?.id === target.id) {
        const previousBoard = previous.find((item) => item.id === target.id);
        if (previousBoard) board = { ...board, position: previousBoard.position };
      }
      onError(error instanceof Error ? error.message : t('Could not move board'));
    } finally {
      if (movingBoardId === target.id) movingBoardId = null;
    }
  }

  async function deleteBoard(target?: KanbanBoardSummaryDto): Promise<void> {
    const candidate = target ?? board;
    if (!candidate) return;
    const deletingId = candidate.id;
    const name = candidate.name;
    menu = null;
    if (
      !(await confirmation?.ask(
        t('Delete this board?'),
        t('“{name}” and all its columns and cards will be permanently deleted.', { name }),
      ))
    )
      return;
    try {
      const response = await fetch(`/api/kanban/boards/${deletingId}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await responseError(response));
      const index = boards.findIndex((item) => item.id === deletingId);
      const nextBoards = boards
        .filter((item) => item.id !== deletingId)
        .map((item, position) => ({ ...item, position }));
      const nextBoard = nextBoards[Math.min(index, Math.max(0, nextBoards.length - 1))] ?? null;
      setBoards(nextBoards);
      if (activeBoardId === deletingId) {
        boardAbortController?.abort();
        boardRequestId += 1;
        board = null;
        loadedBoardId = null;
        loading = false;
        boardLoadError = '';
        onSelectBoard(nextBoard?.id ?? null);
      } else if (board?.id === deletingId) {
        board = null;
      }
      onSuccess(t('Board deleted'));
    } catch (error) {
      onError(error instanceof Error ? error.message : t('Could not delete board'));
    }
  }

  async function addColumn(): Promise<void> {
    if (!board || !newColumnName.trim() || columnBusy) return;
    const boardId = board.id;
    const name = newColumnName.trim();
    const generation = addColumnGeneration;
    columnBusy = true;
    columnError = '';
    try {
      const response = await fetch(`/api/kanban/boards/${boardId}/columns`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const column = (await response.json()) as KanbanColumnDto;
      if (board?.id === boardId && !board.columns.some((item) => item.id === column.id)) {
        syncBoard({
          ...board,
          columnCount: board.columnCount + 1,
          columns: [...board.columns, column],
        });
      } else if (board?.id !== boardId) {
        updateBoardSummary(boardId, (summary) => ({
          ...summary,
          columnCount: summary.columnCount + 1,
          updatedAt: column.updatedAt,
        }));
      }
      if (generation === addColumnGeneration) {
        newColumnName = '';
        addingColumn = false;
        void tick().then(() => {
          const header = columnsElement?.querySelector<HTMLElement>(`[data-column-heading="${CSS.escape(column.id)}"]`);
          header?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          header?.focus();
        });
      }
      onSuccess(t('Column added'));
    } catch (error) {
      columnError = error instanceof Error ? error.message : t('Could not add column');
    } finally {
      columnBusy = false;
    }
  }

  async function startColumnEdit(column: KanbanColumnDto): Promise<void> {
    if (columnBusy || movingColumnId) return;
    if (editingColumnId && editingColumnId !== column.id && !(await confirmDiscard())) return;
    menu = null;
    columnError = '';
    columnEditGeneration += 1;
    editingColumnId = column.id;
    editingColumnName = column.name;
    const generation = columnEditGeneration;
    void tick().then(() => {
      if (generation === columnEditGeneration && editingColumnId === column.id) {
        const input = document.querySelector<HTMLInputElement>(`[data-column-name="${CSS.escape(column.id)}"]`);
        input?.focus();
        input?.select();
      }
    });
  }

  async function saveColumn(column: KanbanColumnDto): Promise<void> {
    if (!board || !editingColumnName.trim() || columnBusy) return;
    const boardId = column.boardId;
    const name = editingColumnName.trim();
    const generation = columnEditGeneration;
    columnBusy = true;
    columnError = '';
    try {
      const response = await fetch(`/api/kanban/columns/${column.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const updated = (await response.json()) as KanbanColumnDto;
      if (board?.id === boardId) {
        syncBoard({
          ...board,
          columns: board.columns.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
        });
      } else {
        updateBoardSummary(boardId, (summary) => ({ ...summary, updatedAt: updated.updatedAt }));
      }
      if (generation === columnEditGeneration) {
        editingColumnId = null;
        void tick().then(() =>
          columnsElement?.querySelector<HTMLElement>(`[data-column-heading="${CSS.escape(column.id)}"]`)?.focus(),
        );
      }
      onSuccess(t('Column renamed'));
    } catch (error) {
      columnError = error instanceof Error ? error.message : t('Could not rename column');
    } finally {
      columnBusy = false;
    }
  }

  async function moveColumn(column: KanbanColumnDto, targetPosition: number): Promise<void> {
    if (!board || movingColumnId || columnBusy) return;
    const boardId = board.id;
    const currentIndex = board.columns.findIndex((item) => item.id === column.id);
    const boundedPosition = Math.min(Math.max(targetPosition, 0), board.columns.length - 1);
    if (currentIndex < 0 || currentIndex === boundedPosition) return;

    const previous = board;
    const nextColumns = [...board.columns];
    const [moved] = nextColumns.splice(currentIndex, 1);
    nextColumns.splice(boundedPosition, 0, moved);
    const reindexed = nextColumns.map((item, position) => ({ ...item, position }));
    movingColumnId = column.id;
    syncBoard({ ...board, columns: reindexed });
    const optimisticRevision = boardRevision;

    try {
      const response = await fetch(`/api/kanban/columns/${column.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ position: boundedPosition }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const updated = (await response.json()) as KanbanColumnDto;
      if (board?.id === boardId && boardRevision === optimisticRevision) {
        syncBoard({
          ...board,
          updatedAt: updated.updatedAt,
          columns: board.columns.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
        });
      } else if (activeBoardId === boardId) {
        await loadBoard(boardId, false);
      } else {
        updateBoardSummary(boardId, (summary) => ({ ...summary, updatedAt: updated.updatedAt }));
      }
      await tick();
      columnsElement
        ?.querySelector<HTMLElement>(`[data-column-heading="${CSS.escape(column.id)}"]`)
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      updateScrollBounds();
    } catch (error) {
      if (board?.id === boardId && activeBoardId === boardId && boardRevision === optimisticRevision) {
        syncBoard(previous);
      }
      onError(error instanceof Error ? error.message : t('Could not move column'));
    } finally {
      if (movingColumnId === column.id) movingColumnId = null;
    }
  }

  async function deleteColumn(column: KanbanColumnDto): Promise<void> {
    if (!board) return;
    const boardId = column.boardId;
    const removedCardCount = board.columns.find((item) => item.id === column.id)?.cards.length ?? 0;
    const message =
      removedCardCount === 0
        ? t('“{name}” will be permanently deleted.', { name: column.name })
        : removedCardCount === 1
          ? t('“{name}” and its 1 card will be permanently deleted.', { name: column.name })
          : t('“{name}” and its {count} cards will be permanently deleted.', {
              name: column.name,
              count: removedCardCount,
            });
    menu = null;
    if (!(await confirmation?.ask(t('Delete this column?'), message))) return;
    try {
      const response = await fetch(`/api/kanban/columns/${column.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await responseError(response));
      if (addingCardColumnId === column.id) closeAddCard(false);
      if (editingColumnId === column.id) {
        editingColumnId = null;
        editingColumnName = '';
        columnError = '';
      }
      if (board?.id === boardId) {
        const currentColumn = board.columns.find((item) => item.id === column.id);
        if (currentColumn) {
          syncBoard({
            ...board,
            columnCount: Math.max(0, board.columnCount - 1),
            cardCount: Math.max(0, board.cardCount - currentColumn.cards.length),
            columns: board.columns
              .filter((item) => item.id !== column.id)
              .map((item, position) => ({ ...item, position })),
          });
        }
      } else {
        updateBoardSummary(boardId, (summary) => ({
          ...summary,
          columnCount: Math.max(0, summary.columnCount - 1),
          cardCount: Math.max(0, summary.cardCount - removedCardCount),
        }));
      }
      onSuccess(t('Column deleted'));
    } catch (error) {
      onError(error instanceof Error ? error.message : t('Could not delete column'));
    }
  }

  async function openAddCard(columnId: string): Promise<void> {
    if (addingCardBusy) return;
    if (addingCardColumnId === columnId) return newCardTextarea?.focus();
    if (newCardTitle.trim() && !(await confirmDiscard())) return;
    filterQuery = '';
    addCardGeneration += 1;
    addingCardColumnId = columnId;
    newCardTitle = '';
    newCardError = '';
    menu = null;
    const generation = addCardGeneration;
    void tick().then(() => {
      if (generation === addCardGeneration && addingCardColumnId === columnId) {
        newCardTextarea?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        newCardTextarea?.focus();
      }
    });
  }

  function closeAddCard(restoreFocus = true): void {
    const columnId = addingCardColumnId;
    addingCardColumnId = null;
    newCardTitle = '';
    newCardError = '';
    const generation = ++addCardGeneration;
    if (restoreFocus && columnId) {
      void tick().then(() => {
        if (generation === addCardGeneration) {
          document.querySelector<HTMLButtonElement>(`[data-add-card="${CSS.escape(columnId)}"]`)?.focus();
        }
      });
    }
  }

  async function cancelAddCard(): Promise<void> {
    if (addingCardBusy || (newCardTitle.trim() && !(await confirmDiscard()))) return;
    closeAddCard();
  }

  function openAddColumn(): void {
    if (columnBusy) return;
    addingColumn = true;
    columnError = '';
    const generation = ++addColumnGeneration;
    void tick().then(() => {
      if (generation !== addColumnGeneration) return;
      newColumnInput?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      newColumnInput?.focus();
    });
  }

  async function cancelColumnEdit(): Promise<void> {
    if (columnBusy) return;
    const columnId = editingColumnId;
    const original = board?.columns.find((column) => column.id === columnId)?.name;
    if (
      ((addingColumn && newColumnName.trim()) || (columnId && editingColumnName !== original)) &&
      !(await confirmDiscard())
    )
      return;
    addingColumn = false;
    newColumnName = '';
    editingColumnId = null;
    columnError = '';
    addColumnGeneration += 1;
    columnEditGeneration += 1;
    void tick().then(() =>
      columnsElement
        ?.querySelector<HTMLElement>(columnId ? `[data-column-heading="${CSS.escape(columnId)}"]` : '[data-add-column]')
        ?.focus(),
    );
  }

  async function addCard(column: KanbanColumnDto): Promise<void> {
    if (!board || !newCardTitle.trim() || addingCardBusy) return;
    const boardId = column.boardId;
    const title = newCardTitle.trim();
    const generation = addCardGeneration;
    addingCardBusy = true;
    newCardError = '';
    try {
      const response = await fetch(`/api/kanban/columns/${column.id}/cards`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const card = (await response.json()) as KanbanCardDto;
      if (board?.id === boardId && !board.columns.some((item) => item.cards.some((value) => value.id === card.id))) {
        syncBoard({
          ...board,
          cardCount: board.cardCount + 1,
          columns: board.columns.map((item) =>
            item.id === column.id ? { ...item, cards: [...item.cards, card] } : item,
          ),
        });
      } else if (board?.id !== boardId) {
        updateBoardSummary(boardId, (summary) => ({
          ...summary,
          cardCount: summary.cardCount + 1,
          updatedAt: card.updatedAt,
        }));
      }
      if (generation === addCardGeneration) {
        if (keepAddingCards) {
          newCardTitle = '';
          addingCardBusy = false;
          await tick();
          newCardTextarea?.focus();
        } else {
          closeAddCard(Boolean(newCardTextarea?.form?.contains(document.activeElement)));
        }
      }
      onSuccess(t('Card added'));
    } catch (error) {
      const message = error instanceof Error ? error.message : t('Could not add card');
      if (generation === addCardGeneration) newCardError = message;
      else onError(message);
    } finally {
      addingCardBusy = false;
    }
  }

  async function duplicateCard(card: KanbanCardDto): Promise<void> {
    if (!board || busyCardId) return;
    const boardId = card.boardId;
    busyCardId = card.id;
    try {
      const response = await fetch(`/api/kanban/columns/${card.columnId}/cards`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: card.title, description: card.description }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const created = (await response.json()) as KanbanCardDto;
      if (board?.id === boardId && !board.columns.some((item) => item.cards.some((value) => value.id === created.id))) {
        syncBoard({
          ...board,
          cardCount: board.cardCount + 1,
          columns: board.columns.map((item) =>
            item.id === card.columnId ? { ...item, cards: [...item.cards, created] } : item,
          ),
        });
      } else if (board?.id !== boardId) {
        updateBoardSummary(boardId, (summary) => ({
          ...summary,
          cardCount: summary.cardCount + 1,
          updatedAt: created.updatedAt,
        }));
      }
      onSuccess(t('Card duplicated'));
    } catch (error) {
      onError(error instanceof Error ? error.message : t('Could not duplicate card'));
    } finally {
      if (busyCardId === card.id) busyCardId = null;
    }
  }

  function openCardDialog(card: KanbanCardDto): void {
    if (busyCardId) return;
    menu = null;
    cancelCardPreview();
    cardError = '';
    cardDescMode = 'write';
    cardPreviewHtml = '';
    cardPreviewError = '';
    editingCard = card;
    cardTitle = card.title;
    cardDescription = card.description;
    cardColumnId = card.columnId;
  }

  async function closeCardDialog(): Promise<void> {
    if (cardDialogBusy) return;
    if (cardDirty && !(await confirmDiscard())) return;
    cancelCardPreview();
    editingCard = null;
  }

  async function saveCard(): Promise<void> {
    if (!board || !editingCard || !cardTitle.trim() || cardDialogBusy) return;
    const boardId = board.id;
    const card = editingCard;
    const nextColumnId = cardColumnId;
    const nextTitle = cardTitle.trim();
    const nextDescription = cardDescription.trim();
    cardDialogBusy = true;
    cardError = '';
    try {
      const targetColumn = board.columns.find((column) => column.id === nextColumnId);
      if (!targetColumn) throw new Error(t('Column not found'));
      const moving = card.columnId !== nextColumnId;
      const response = await fetch(`/api/kanban/cards/${card.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: nextTitle,
          description: nextDescription,
          ...(moving ? { columnId: nextColumnId, position: targetColumn.cards.length } : {}),
        }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      cancelCardPreview();
      editingCard = null;
      if (activeBoardId === boardId && !(await loadBoard(boardId, false))) return;
      onSuccess(t('Card updated'));
    } catch (error) {
      cardError = error instanceof Error ? error.message : t('Could not update card');
    } finally {
      cardDialogBusy = false;
    }
  }

  async function deleteCard(card: KanbanCardDto, fromDialog = false): Promise<void> {
    if (!board) return;
    const boardId = card.boardId;
    menu = null;
    const confirmTarget = fromDialog ? (dialogConfirmation ?? confirmation) : confirmation;
    if (
      !(await confirmTarget?.ask(
        t('Delete this card?'),
        t('“{name}” will be permanently deleted.', { name: card.title }),
      ))
    )
      return;
    if (fromDialog) cardDialogBusy = true;
    try {
      const response = await fetch(`/api/kanban/cards/${card.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await responseError(response));
      if (board?.id === boardId) {
        const containsCard = board.columns.some((column) => column.cards.some((item) => item.id === card.id));
        if (containsCard) {
          syncBoard({
            ...board,
            cardCount: Math.max(0, board.cardCount - 1),
            columns: board.columns.map((column) => ({
              ...column,
              cards: column.cards
                .filter((item) => item.id !== card.id)
                .map((item, position) => ({ ...item, position })),
            })),
          });
        }
      } else {
        updateBoardSummary(boardId, (summary) => ({
          ...summary,
          cardCount: Math.max(0, summary.cardCount - 1),
        }));
      }
      if (editingCard?.id === card.id) {
        cancelCardPreview();
        editingCard = null;
      }
      onSuccess(t('Card deleted'));
    } catch (error) {
      const message = error instanceof Error ? error.message : t('Could not delete card');
      if (fromDialog) cardError = message;
      else onError(message);
    } finally {
      if (fromDialog) cardDialogBusy = false;
    }
  }

  function movedBoard(card: KanbanCardDto, targetColumnId: string, targetPosition: number): KanbanBoardDto | null {
    if (!board) return null;
    const sourceColumn = board.columns.find((column) => column.id === card.columnId);
    const targetColumn = board.columns.find((column) => column.id === targetColumnId);
    if (!sourceColumn || !targetColumn) return null;

    const columns = board.columns.map((column) => {
      const withoutCard = column.cards.filter((item) => item.id !== card.id);
      if (column.id !== targetColumnId) {
        return { ...column, cards: withoutCard.map((item, position) => ({ ...item, position })) };
      }
      const nextCards = [...withoutCard];
      nextCards.splice(Math.min(Math.max(targetPosition, 0), nextCards.length), 0, {
        ...card,
        columnId: targetColumnId,
      });
      return { ...column, cards: nextCards.map((item, position) => ({ ...item, position })) };
    });
    return { ...board, columns };
  }

  async function moveCard(card: KanbanCardDto, targetColumnId: string, targetPosition: number): Promise<void> {
    if (!board || busyCardId) return;
    const boardId = board.id;
    const sourcePosition = board.columns
      .find((column) => column.id === card.columnId)
      ?.cards.findIndex((item) => item.id === card.id);
    if (card.columnId === targetColumnId && sourcePosition === targetPosition) return;

    const previous = board;
    const optimistic = movedBoard(card, targetColumnId, targetPosition);
    if (!optimistic) return;
    busyCardId = card.id;
    syncBoard(optimistic);
    const optimisticRevision = boardRevision;
    try {
      const response = await fetch(`/api/kanban/cards/${card.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ columnId: targetColumnId, position: targetPosition }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const updated = (await response.json()) as KanbanCardDto;
      if (board?.id === boardId && boardRevision === optimisticRevision) {
        syncBoard({
          ...board,
          columns: board.columns.map((column) => ({
            ...column,
            cards: column.cards.map((item) => (item.id === updated.id ? updated : item)),
          })),
        });
      } else if (activeBoardId === boardId) {
        await loadBoard(boardId, false);
      } else {
        updateBoardSummary(boardId, (summary) => ({ ...summary, updatedAt: updated.updatedAt }));
      }
    } catch (error) {
      if (board?.id === boardId && activeBoardId === boardId && boardRevision === optimisticRevision) {
        syncBoard(previous);
      }
      onError(error instanceof Error ? error.message : t('Could not move card'));
    } finally {
      if (busyCardId === card.id) busyCardId = null;
    }
  }

  function isNoOpCardDrop(columnId: string, index: number): boolean {
    if (!draggedCardId || !board) return false;
    const sourceColumn = board.columns.find((column) => column.cards.some((item) => item.id === draggedCardId));
    if (!sourceColumn || sourceColumn.id !== columnId) return false;
    const sourceIndex = sourceColumn.cards.findIndex((item) => item.id === draggedCardId);
    return sourceIndex === index;
  }

  function isNoOpColumnDrop(targetSlot: number): boolean {
    if (!draggedColumnId || !board) return false;
    const sourceIndex = board.columns.findIndex((item) => item.id === draggedColumnId);
    return sourceIndex < 0 || targetSlot === sourceIndex || targetSlot === sourceIndex + 1;
  }

  function beginDrag(event: DragEvent, card: KanbanCardDto): void {
    if (busyCardId || filterText || editingColumnId || addingCardColumnId || movingColumnId) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    draggedColumnId = null;
    dragTargetColumnPosition = null;
    draggedCardId = card.id;
    event.dataTransfer?.setData('text/plain', card.id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    dragPointer = { x: event.clientX, y: event.clientY };
    cancelAnimationFrame(dragScrollFrame);
    dragScrollFrame = requestAnimationFrame(scrollWhileDragging);
  }

  function beginColumnDrag(event: DragEvent, column: KanbanColumnDto): void {
    if (
      draggedCardId ||
      busyCardId ||
      columnBusy ||
      movingColumnId ||
      editingColumnId ||
      addingCardColumnId ||
      filterText
    ) {
      event.preventDefault();
      return;
    }
    const target = event.target;
    if (target instanceof Element && target.closest('button, input, textarea')) {
      event.preventDefault();
      return;
    }
    draggedColumnId = column.id;
    event.dataTransfer?.setData('text/plain', column.id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    dragPointer = { x: event.clientX, y: event.clientY };
    cancelAnimationFrame(dragScrollFrame);
    dragScrollFrame = requestAnimationFrame(scrollWhileDragging);
  }

  function scrollWhileDragging(): void {
    if ((!draggedCardId && !draggedColumnId) || !columnsElement) return;
    const bounds = columnsElement.getBoundingClientRect();
    const edge = 56;
    if (dragPointer.y >= bounds.top && dragPointer.y <= bounds.bottom) {
      if (dragPointer.x < bounds.left + edge) {
        columnsElement.scrollLeft -= 12;
        updateScrollBounds();
      } else if (dragPointer.x > bounds.right - edge) {
        columnsElement.scrollLeft += 12;
        updateScrollBounds();
      }
    }
    if (draggedCardId) {
      if (dragPointer.y < 80) window.scrollBy(0, -10);
      else if (dragPointer.y > window.innerHeight - 80) window.scrollBy(0, 10);
    }
    dragScrollFrame = requestAnimationFrame(scrollWhileDragging);
  }

  function insertionIndex(event: DragEvent, columnElement: HTMLElement): number {
    const list = columnElement.querySelector<HTMLElement>('.kanban-card-list') ?? columnElement;
    const cards = [...list.querySelectorAll<HTMLElement>('[data-kanban-card]')].filter(
      (element) => element.dataset.kanbanCard !== draggedCardId,
    );
    const index = cards.findIndex((element) => {
      const rect = element.getBoundingClientRect();
      return event.clientY < rect.top + rect.height / 2;
    });
    return index < 0 ? cards.length : index;
  }

  function allowColumnDrop(event: DragEvent, column: KanbanColumnDto, columnIndex: number): void {
    if (draggedColumnId && !movingColumnId && !columnBusy) {
      event.preventDefault();
      dragPointer = { x: event.clientX, y: event.clientY };
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const slot = event.clientX < rect.left + rect.width / 2 ? columnIndex : columnIndex + 1;
      dragTargetColumnPosition = isNoOpColumnDrop(slot) ? null : slot;
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
      return;
    }
    if (!draggedCardId || busyCardId || filterText) return;
    event.preventDefault();
    dragPointer = { x: event.clientX, y: event.clientY };
    const nextIndex = insertionIndex(event, event.currentTarget as HTMLElement);
    dragTargetColumnId = column.id;
    dragTargetIndex = isNoOpCardDrop(column.id, nextIndex) ? null : nextIndex;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  function leaveColumnDrop(event: DragEvent, columnId: string): void {
    if (event.relatedTarget instanceof Node && event.currentTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    if (dragTargetColumnId === columnId) {
      dragTargetColumnId = null;
      dragTargetIndex = null;
    }
  }

  function dropOnColumn(event: DragEvent, column: KanbanColumnDto, columnIndex: number): void {
    event.preventDefault();
    if (draggedColumnId && board && !movingColumnId && !columnBusy) {
      const sourceIndex = board.columns.findIndex((item) => item.id === draggedColumnId);
      const sourceColumn = sourceIndex >= 0 ? board.columns[sourceIndex] : undefined;
      const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
      const slot = event.clientX < rect.left + rect.width / 2 ? columnIndex : columnIndex + 1;
      endDrag();
      if (!sourceColumn || sourceIndex < 0 || slot === sourceIndex || slot === sourceIndex + 1) return;
      const targetPosition = slot > sourceIndex ? slot - 1 : slot;
      void moveColumn(sourceColumn, targetPosition);
      return;
    }
    if (!draggedCardId || busyCardId || filterText) return endDrag();
    const cardId = draggedCardId;
    const card = board?.columns.flatMap((item) => item.cards).find((item) => item.id === cardId);
    if (!card) return endDrag();

    const position = insertionIndex(event, event.currentTarget as HTMLElement);
    endDrag();
    void moveCard(card, column.id, position);
  }

  function endDrag(): void {
    cancelAnimationFrame(dragScrollFrame);
    draggedCardId = null;
    dragTargetColumnId = null;
    dragTargetIndex = null;
    draggedColumnId = null;
    dragTargetColumnPosition = null;
  }

  function canMoveVertically(direction: -1 | 1): boolean {
    if (menu?.kind !== 'card' || !board || busyCardId) return false;
    const card = menu.item;
    const cards = board.columns.find((column) => column.id === card.columnId)?.cards ?? [];
    const position = cards.findIndex((item) => item.id === card.id) + direction;
    return position >= 0 && position < cards.length;
  }

  function moveVertically(direction: -1 | 1): void {
    if (menu?.kind !== 'card' || !board) return;
    const card = menu.item;
    const position = board.columns
      .find((column) => column.id === card.columnId)
      ?.cards.findIndex((item) => item.id === card.id);
    menu = null;
    if (position !== undefined) void moveCard(card, card.columnId, position + direction);
  }

  function moveSideways(card: KanbanCardDto, direction: -1 | 1): void {
    if (!board) return;
    menu = null;
    const currentIndex = board.columns.findIndex((column) => column.id === card.columnId);
    const target = board.columns[currentIndex + direction];
    if (target) void moveCard(card, target.id, target.cards.length);
  }

  function dateLabel(value: string): string {
    return new Intl.DateTimeFormat(i18n.locale, { month: 'short', day: 'numeric' }).format(new Date(value));
  }

  function handleBoardTabKeydown(event: KeyboardEvent, index: number): void {
    let nextIndex: number | undefined;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % boards.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + boards.length) % boards.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = boards.length - 1;
    if (nextIndex === undefined || !boards[nextIndex]) return;

    event.preventDefault();
    const nextBoard = boards[nextIndex];
    void selectBoard(nextBoard.id);
  }

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      if (document.querySelector('[role="alertdialog"]')) return;
      if (editingCard) {
        event.preventDefault();
        void saveCard();
        return;
      }
      if (boardDialogMode) {
        event.preventDefault();
        void saveBoard();
        return;
      }
    }
    if (event.key !== 'Escape') return;
    if (draggedCardId || draggedColumnId) return endDrag();
    if (menu) {
      menu = null;
      return;
    }
    if (editingCard || boardDialogMode || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
    if (addingCardColumnId) void cancelAddCard();
    else if (addingColumn || editingColumnId) void cancelColumnEdit();
  }
</script>

<ConfirmDialog bind:this={confirmation} />

<svelte:window onkeydown={handleWindowKeydown} />

<section class="kanban-workspace" aria-label={t('Kanban workspace')} aria-busy={loading}>
  <div class="board-switcher-row">
    <div class="kanban-board-switcher-copy">
      <LayoutDashboard size={17} aria-hidden="true" />
      <span>{t('Boards')}</span>
    </div>
    <div
      bind:this={boardTabsElement}
      use:observeTabs
      class="board-tabs"
      class:more-start={tabsCanScrollLeft}
      class:more-end={tabsCanScrollRight}
      role="tablist"
      aria-label={t('Kanban boards')}
      onscroll={updateTabScrollBounds}
    >
      {#each boards as item, index (item.id)}
        <button
          type="button"
          role="tab"
          data-board-id={item.id}
          id={`board-tab-${item.id}`}
          aria-controls={`board-panel-${item.id}`}
          aria-selected={activeBoardId === item.id}
          tabindex={activeBoardId === item.id ? 0 : -1}
          class:active={activeBoardId === item.id}
          class:liquid-glass-surface={activeBoardId === item.id}
          style={`--board-color: ${item.color}`}
          onclick={() => void selectBoard(item.id)}
          onkeydown={(event) => handleBoardTabKeydown(event, index)}
          oncontextmenu={(event) => openItemContextMenu(event, { kind: 'board-tab', item, boardIndex: index })}
        >
          <span class="board-tab-dot" aria-hidden="true"></span>
          <span>{item.name}</span>
          <small aria-label={t(item.cardCount === 1 ? '{count} card' : '{count} cards', { count: item.cardCount })}
            >{item.cardCount}</small
          >
        </button>
      {/each}
    </div>
    <button
      class="icon-button board-add-button"
      aria-label={t('Create board')}
      title={t('Create board')}
      onclick={() => void openBoardDialog()}
    >
      <Plus size={18} />
    </button>
  </div>

  {#if loading}
    <div class="kanban-loading" role="status"><LoaderCircle class="spin" size={20} /> {t('Loading board...')}</div>
  {:else if boardLoadError && activeBoardId}
    <div class="kanban-loading kanban-load-error" role="alert">
      <span>{t(boardLoadError)}</span>
      <button class="primary-button" onclick={() => void loadBoard(activeBoardId)}>{t('Retry')}</button>
    </div>
  {:else if board && activeBoardId === board.id}
    <div
      id={`board-panel-${board.id}`}
      class="kanban-board-panel"
      role="tabpanel"
      aria-labelledby={`board-tab-${board.id}`}
      tabindex="0"
    >
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <header
        class="kanban-board-header"
        style={`--board-color: ${board.color}`}
        oncontextmenu={openCurrentBoardContextMenu}
      >
        <div class="kanban-board-title">
          <span aria-hidden="true"></span>
          <div>
            <h1>{board.name}</h1>
            <p>
              {t(board.cardCount === 1 ? '{count} card' : '{count} cards', { count: board.cardCount })} ·
              {t(board.columnCount === 1 ? '{count} column' : '{count} columns', { count: board.columnCount })}
            </p>
          </div>
        </div>
        <div class="menu-wrap">
          <button
            class="icon-button"
            aria-label={t('Board actions')}
            aria-haspopup="menu"
            aria-expanded={menu?.kind === 'board' && menu.item.id === board.id}
            aria-controls={menu?.kind === 'board' && menu.item.id === board.id
              ? `kanban-board-menu-${board.id}`
              : undefined}
            title={t('Board actions')}
            onclick={toggleCurrentBoardMenu}
            onkeydown={openCurrentBoardMenuFromKeyboard}
          >
            <MoreHorizontal size={18} />
          </button>
        </div>
      </header>

      <div class="kanban-board-tools">
        <label class="kanban-filter">
          <Search size={15} aria-hidden="true" />
          <input
            bind:value={filterQuery}
            type="search"
            placeholder={t('Filter cards')}
            aria-label={t('Filter cards')}
          />
          {#if filterQuery}<span>{matchCount}</span>{/if}
          {#if filterQuery}<button
              class="kanban-clear-filter"
              type="button"
              aria-label={t('Clear')}
              onclick={() => (filterQuery = '')}><X size={14} /></button
            >{/if}
        </label>
        <div class="kanban-scroll-controls" role="group" aria-label={t('Scroll columns')}>
          <button
            class="icon-button"
            aria-label={t('Scroll columns left')}
            title={t('Scroll columns left')}
            disabled={!canScrollLeft}
            onclick={() => scrollColumns(-1)}><ArrowLeft size={16} /></button
          >
          <button
            class="icon-button"
            aria-label={t('Scroll columns right')}
            title={t('Scroll columns right')}
            disabled={!canScrollRight}
            onclick={() => scrollColumns(1)}><ArrowRight size={16} /></button
          >
        </div>
        <button class="secondary-button kanban-toolbar-add" onclick={openAddColumn} disabled={columnBusy}
          ><Plus size={15} />{t('Add column')}</button
        >
      </div>
      {#if filterText && matchCount === 0 && board.cardCount > 0}
        <div class="kanban-filter-empty" role="status">
          <span>{t('No cards match “{query}”.', { query: filterQuery.trim() })}</span>
          <button class="secondary-button" type="button" onclick={() => (filterQuery = '')}>{t('Clear filter')}</button>
        </div>
      {/if}
      {#if columnError}<p class="kanban-inline-error" role="alert">{t(columnError)}</p>{/if}
      <!-- The scroll region is keyboard focusable so arrow keys can reach off-screen columns. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div
        bind:this={columnsElement}
        use:observeColumns
        class="kanban-columns"
        class:dragging-cards={Boolean(draggedCardId)}
        class:dragging-columns={Boolean(draggedColumnId)}
        class:filtered={Boolean(filterText)}
        class:more-start={canScrollLeft}
        class:more-end={canScrollRight}
        role="region"
        tabindex="0"
        onscroll={updateScrollBounds}
        onkeydown={handleColumnsKeydown}
        ondragleave={(event) => {
          if (
            draggedColumnId &&
            (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget))
          ) {
            dragTargetColumnPosition = null;
          }
        }}
        aria-label={t('Columns in {name}', { name: board.name })}
      >
        {#each visibleColumns as column, columnIndex (column.id)}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <section
            class="kanban-column"
            class:column-dragging={draggedColumnId === column.id}
            class:column-busy={movingColumnId === column.id}
            class:column-drop-before={dragTargetColumnPosition === columnIndex}
            class:column-drop-after={dragTargetColumnPosition === columnIndex + 1 &&
              columnIndex === visibleColumns.length - 1}
            style={`--board-color: ${board.color}`}
            ondragover={(event) => allowColumnDrop(event, column, columnIndex)}
            ondragleave={(event) => leaveColumnDrop(event, column.id)}
            ondrop={(event) => dropOnColumn(event, column, columnIndex)}
            oncontextmenu={(event) => openItemContextMenu(event, { kind: 'column', item: column, columnIndex })}
          >
            <header
              data-column-heading={column.id}
              tabindex="-1"
              draggable={!draggedCardId &&
                !busyCardId &&
                !columnBusy &&
                !movingColumnId &&
                !editingColumnId &&
                !addingCardColumnId &&
                !filterText}
              ondragstart={(event) => beginColumnDrag(event, column)}
              ondragend={endDrag}
            >
              {#if editingColumnId === column.id}
                <form
                  class="column-name-form"
                  aria-busy={columnBusy}
                  onsubmit={(event) => {
                    event.preventDefault();
                    void saveColumn(column);
                  }}
                >
                  <input
                    data-column-name={column.id}
                    bind:value={editingColumnName}
                    maxlength="60"
                    aria-label={t('Column name')}
                    required
                  />
                  <button
                    class="icon-button"
                    type="submit"
                    aria-label={t('Save column name')}
                    title={t('Save')}
                    disabled={columnBusy}
                  >
                    {#if columnBusy}<LoaderCircle class="spin" size={15} />{:else}<Check size={15} />{/if}
                  </button>
                  <button
                    class="icon-button"
                    type="button"
                    aria-label={t('Cancel rename')}
                    title={t('Cancel')}
                    onclick={() => {
                      void cancelColumnEdit();
                    }}
                  >
                    <X size={15} />
                  </button>
                </form>
              {:else}
                <div
                  class="kanban-column-title"
                  ondblclick={() => void startColumnEdit(column)}
                  title={t('Double-click to rename')}
                >
                  <span aria-hidden="true"></span>
                  <h2>{column.name}</h2>
                  <small>{filterText ? `${column.cards.length}/${column.totalCount}` : column.cards.length}</small>
                </div>
                <div class="menu-wrap">
                  <button
                    class="icon-button"
                    aria-label={t('Actions for {name}', { name: column.name })}
                    aria-haspopup="menu"
                    aria-expanded={menu?.kind === 'column' && menu.item.id === column.id}
                    aria-controls={menu?.kind === 'column' && menu.item.id === column.id
                      ? `kanban-column-menu-${column.id}`
                      : undefined}
                    title={t('Column actions')}
                    disabled={movingColumnId === column.id}
                    onclick={(event) => toggleMenuFromButton(event, { kind: 'column', item: column, columnIndex })}
                    onkeydown={(event) => openMenuFromKeyboard(event, { kind: 'column', item: column, columnIndex })}
                  >
                    {#if movingColumnId === column.id}<LoaderCircle class="spin" size={15} />{:else}<MoreHorizontal
                        size={17}
                      />{/if}
                  </button>
                </div>
              {/if}
            </header>

            <div
              class:drag-target={dragTargetColumnId === column.id && Boolean(draggedCardId)}
              class:composing={addingCardColumnId === column.id}
              class:drop-at-end={dragTargetColumnId === column.id &&
                dragTargetIndex !== null &&
                dragTargetIndex === column.cards.filter((card) => card.id !== draggedCardId).length}
              class="kanban-card-list"
              role="list"
            >
              {#each column.cards as card (card.id)}
                {@const taskSummary = countMarkdownTasks(card.description)}
                <article
                  class:dragging={draggedCardId === card.id}
                  class:busy={busyCardId === card.id}
                  class:drop-before={dragTargetColumnId === column.id &&
                    dragTargetIndex !== null &&
                    card.id !== draggedCardId &&
                    dragTargetIndex ===
                      column.cards.filter((item) => item.id !== draggedCardId).findIndex((item) => item.id === card.id)}
                  class="kanban-card"
                  data-kanban-card={card.id}
                  role="listitem"
                  draggable={!busyCardId && !filterText && !editingColumnId && !addingCardColumnId && !movingColumnId}
                  ondragstart={(event) => beginDrag(event, card)}
                  ondragend={endDrag}
                  oncontextmenu={(event) => openItemContextMenu(event, { kind: 'card', item: card, columnIndex })}
                >
                  <div class="kanban-card-topline">
                    <span class="kanban-drag-handle" aria-hidden="true"><GripVertical size={15} /></span>
                    <button class="kanban-card-open" onclick={() => openCardDialog(card)}>{card.title}</button>
                    <div class="menu-wrap">
                      <button
                        class="icon-button"
                        aria-label={t('Actions for {name}', { name: card.title })}
                        aria-haspopup="menu"
                        aria-expanded={menu?.kind === 'card' && menu.item.id === card.id}
                        aria-controls={menu?.kind === 'card' && menu.item.id === card.id
                          ? `kanban-card-menu-${card.id}`
                          : undefined}
                        title={t('Card actions')}
                        disabled={busyCardId === card.id}
                        onclick={(event) => toggleMenuFromButton(event, { kind: 'card', item: card, columnIndex })}
                        onkeydown={(event) => openMenuFromKeyboard(event, { kind: 'card', item: card, columnIndex })}
                      >
                        {#if busyCardId === card.id}<LoaderCircle class="spin" size={14} />{:else}<MoreHorizontal
                            size={16}
                          />{/if}
                      </button>
                    </div>
                  </div>
                  {#if card.description}
                    <p>{card.description}</p>
                  {/if}
                  <footer>
                    {#if taskSummary.total > 0}
                      <span
                        class="kanban-card-tasks"
                        class:complete={taskSummary.done === taskSummary.total}
                        aria-label={t('{done} of {total} tasks completed', {
                          done: taskSummary.done,
                          total: taskSummary.total,
                        })}
                      >
                        <ListChecks size={12} aria-hidden="true" />
                        <span>{taskSummary.done}/{taskSummary.total}</span>
                      </span>
                    {/if}
                    <time datetime={card.updatedAt}>{dateLabel(card.updatedAt)}</time>
                  </footer>
                </article>
              {/each}
            </div>

            {#if addingCardColumnId === column.id}
              <form
                class="kanban-add-card-form"
                aria-label={t('Add card to {name}', { name: column.name })}
                aria-busy={addingCardBusy}
                onsubmit={(event) => {
                  event.preventDefault();
                  void addCard(column);
                }}
              >
                <textarea
                  bind:this={newCardTextarea}
                  bind:value={newCardTitle}
                  maxlength="200"
                  rows="3"
                  placeholder={t('What needs to be done?')}
                  aria-label={t('Card title')}
                  aria-describedby={`new-card-hint-${column.id}${newCardError ? ` new-card-error-${column.id}` : ''}`}
                  aria-invalid={Boolean(newCardError)}
                  disabled={addingCardBusy}
                  oninput={() => (newCardError = '')}
                  onkeydown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
                      event.preventDefault();
                      void addCard(column);
                    }
                  }}
                  required></textarea>
                {#if newCardError}
                  <p class="kanban-add-card-error" id={`new-card-error-${column.id}`} role="alert">{t(newCardError)}</p>
                {/if}
                <div class="kanban-add-card-actions">
                  <button class="primary-button" type="submit" disabled={addingCardBusy || !newCardTitle.trim()}>
                    {#if addingCardBusy}<LoaderCircle class="spin" size={14} />{:else}<Plus size={14} />{/if}
                    {addingCardBusy ? t('Adding…') : t('Add card')}
                  </button>
                  <button
                    class="kanban-cancel-card"
                    type="button"
                    aria-label={t('Cancel new card')}
                    disabled={addingCardBusy}
                    onclick={() => void cancelAddCard()}
                  >
                    {t('Cancel')}
                  </button>
                  <label class="kanban-keep-adding"
                    ><input type="checkbox" bind:checked={keepAddingCards} disabled={addingCardBusy} />{t(
                      'Keep adding',
                    )}</label
                  >
                </div>
                <p class="kanban-add-card-hint" id={`new-card-hint-${column.id}`}>
                  {t('Enter to add · Shift+Enter for a new line')}
                </p>
              </form>
            {:else}
              <button
                class="kanban-add-card"
                data-add-card={column.id}
                disabled={addingCardBusy}
                onclick={() => void openAddCard(column.id)}><Plus size={15} /> {t('Add card')}</button
              >
            {/if}
          </section>
        {/each}

        <section class="kanban-column kanban-new-column">
          {#if addingColumn}
            <form
              aria-busy={columnBusy}
              onsubmit={(event) => {
                event.preventDefault();
                void addColumn();
              }}
            >
              <input
                bind:this={newColumnInput}
                bind:value={newColumnName}
                maxlength="60"
                placeholder={t('Column name')}
                aria-label={t('Column name')}
                disabled={columnBusy}
                required
              />
              <div>
                <button class="primary-button" type="submit" disabled={columnBusy || !newColumnName.trim()}>
                  {#if columnBusy}<LoaderCircle class="spin" size={14} />{:else}<Plus size={14} />{/if}
                  {t('Add column')}
                </button>
                <button
                  data-add-column
                  class="icon-button"
                  type="button"
                  aria-label={t('Cancel new column')}
                  title={t('Cancel')}
                  disabled={columnBusy}
                  onclick={() => void cancelColumnEdit()}
                >
                  <X size={16} />
                </button>
              </div>
            </form>
          {:else}
            <button data-add-column onclick={openAddColumn}><Plus size={17} /> {t('Add column')}</button>
          {/if}
        </section>
      </div>
    </div>
  {:else}
    <div class="empty-state kanban-empty">
      <div class="empty-glyph"><LayoutDashboard size={22} /></div>
      <h2>{t('Create your first board')}</h2>
      <p>{t('A little plan, a big project. Give it a place to grow, one card at a time.')}</p>
      <button class="primary-button" onclick={() => void openBoardDialog()}><Plus size={15} /> {t('New board')}</button>
    </div>
  {/if}
</section>

{#if menu}
  <ContextMenu
    id={`kanban-${menu.kind}-menu-${menu.item.id}`}
    label={t('Actions for {name}', { name: menu.kind === 'card' ? menu.item.title : menu.item.name })}
    placement={menu.placement}
    returnFocus={menu.returnFocus}
    initialFocus={menu.initialFocus}
    onClose={() => (menu = null)}
  >
    {#if menu.kind === 'board-tab'}
      <button role="menuitem" tabindex="-1" onclick={openBoardFromMenu}>
        <LayoutDashboard size={15} aria-hidden="true" />
        <span>{t('Open board')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={!canMoveMenuBoard(-1)} onclick={() => moveBoardFromMenu(-1)}>
        <ArrowLeft size={15} aria-hidden="true" />
        <span>{t('Move left')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={!canMoveMenuBoard(1)} onclick={() => moveBoardFromMenu(1)}>
        <ArrowRight size={15} aria-hidden="true" />
        <span>{t('Move right')}</span>
      </button>
      <button role="menuitem" tabindex="-1" onclick={() => void copyBoardNameFromMenu()}>
        <CopyIcon size={15} aria-hidden="true" />
        <span>{t('Copy board name')}</span>
      </button>
      <div role="separator"></div>
      <button role="menuitem" tabindex="-1" onclick={editBoardFromMenu}>
        <Edit3 size={15} aria-hidden="true" />
        <span>{t('Edit board')}</span>
      </button>
      <button class="danger" role="menuitem" tabindex="-1" onclick={deleteBoardFromMenu}>
        <Trash2 size={15} aria-hidden="true" />
        <span>{t('Delete board')}</span>
      </button>
    {:else if menu.kind === 'board'}
      <button role="menuitem" tabindex="-1" onclick={editBoardFromMenu}>
        <Edit3 size={15} aria-hidden="true" />
        <span>{t('Edit board')}</span>
      </button>
      <button class="danger" role="menuitem" tabindex="-1" onclick={deleteBoardFromMenu}>
        <Trash2 size={15} aria-hidden="true" />
        <span>{t('Delete board')}</span>
      </button>
    {:else if menu.kind === 'column'}
      <button role="menuitem" tabindex="-1" onclick={addCardFromMenu}>
        <Plus size={15} aria-hidden="true" />
        <span>{t('Add card')}</span>
      </button>
      <button role="menuitem" tabindex="-1" onclick={renameColumnFromMenu}>
        <Edit3 size={15} aria-hidden="true" />
        <span>{t('Rename')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={!canMoveMenuColumn(-1)} onclick={() => moveColumnFromMenu(-1)}>
        <ArrowLeft size={15} aria-hidden="true" />
        <span>{t('Move left')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={!canMoveMenuColumn(1)} onclick={() => moveColumnFromMenu(1)}>
        <ArrowRight size={15} aria-hidden="true" />
        <span>{t('Move right')}</span>
      </button>
      <div role="separator"></div>
      <button class="danger" role="menuitem" tabindex="-1" onclick={deleteColumnFromMenu}>
        <Trash2 size={15} aria-hidden="true" />
        <span>{t('Delete')}</span>
      </button>
    {:else}
      <button role="menuitem" tabindex="-1" disabled={!canMoveMenuCard(-1)} onclick={() => moveCardFromMenu(-1)}>
        <ArrowLeft size={15} aria-hidden="true" />
        <span>{t('Move left')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={!canMoveMenuCard(1)} onclick={() => moveCardFromMenu(1)}>
        <ArrowRight size={15} aria-hidden="true" />
        <span>{t('Move right')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={!canMoveVertically(-1)} onclick={() => moveVertically(-1)}>
        <ArrowUp size={15} aria-hidden="true" />
        <span>{t('Move up')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={!canMoveVertically(1)} onclick={() => moveVertically(1)}>
        <ArrowDown size={15} aria-hidden="true" />
        <span>{t('Move down')}</span>
      </button>
      <div role="separator"></div>
      <button role="menuitem" tabindex="-1" onclick={editCardFromMenu}>
        <Edit3 size={15} aria-hidden="true" />
        <span>{t('Edit')}</span>
      </button>
      <button role="menuitem" tabindex="-1" disabled={Boolean(busyCardId)} onclick={duplicateCardFromMenu}>
        <CopyPlus size={15} aria-hidden="true" />
        <span>{t('Duplicate')}</span>
      </button>
      <button role="menuitem" tabindex="-1" onclick={() => void copyCardFromMenu()}>
        <CopyIcon size={15} aria-hidden="true" />
        <span>{t('Copy card')}</span>
      </button>
      <div role="separator"></div>
      <button class="danger" role="menuitem" tabindex="-1" onclick={deleteCardFromMenu}>
        <Trash2 size={15} aria-hidden="true" />
        <span>{t('Delete')}</span>
      </button>
    {/if}
  </ContextMenu>
{/if}

{#if boardDialogMode}
  <div class="dialog-layer" role="presentation">
    <button class="dialog-scrim" aria-label={t('Close board dialog')} onclick={() => void closeBoardDialog()}></button>
    <div
      use:modalFocus={{ onDismiss: () => void closeBoardDialog() }}
      class="dialog kanban-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="board-dialog-title"
      aria-busy={boardBusy}
    >
      <header>
        <div class="dialog-title">
          <LayoutDashboard size={19} />
          <h2 id="board-dialog-title">{boardDialogMode === 'create' ? t('New board') : t('Edit board')}</h2>
        </div>
        <button class="icon-button" aria-label={t('Close')} title={t('Close')} onclick={() => void closeBoardDialog()}
          ><X size={18} /></button
        >
      </header>
      <form
        class="dialog-form"
        onsubmit={(event) => {
          event.preventDefault();
          void saveBoard();
        }}
      >
        {#if boardError}<p class="kanban-dialog-error" role="alert">{t(boardError)}</p>{/if}
        <label>
          <span>{t('Board name')}</span>
          <input
            data-dialog-initial-focus
            bind:value={boardName}
            maxlength="80"
            placeholder={t('Product launch')}
            required
          />
        </label>
        <fieldset class="board-color-field">
          <legend>{t('Board color')}</legend>
          <div class="board-color-swatches">
            {#each boardColors as color (color)}
              <button
                type="button"
                class:active={boardColor === color}
                style={`--swatch-color: ${color}`}
                aria-label={t('Choose {name}', { name: boardColorNames.get(color) ?? color })}
                aria-pressed={boardColor === color}
                onclick={() => (boardColor = color)}
              >
                {#if boardColor === color}<Check size={15} />{/if}
              </button>
            {/each}
          </div>
        </fieldset>
        <button type="submit" class="primary-button wide" disabled={boardBusy || !boardName.trim()}>
          {#if boardBusy}<LoaderCircle class="spin" size={16} />{:else}<Check size={16} />{/if}
          {boardDialogMode === 'create' ? t('Create board') : t('Save changes')}
        </button>
      </form>
      <ConfirmDialog bind:this={dialogConfirmation} />
    </div>
  </div>
{/if}

{#if editingCard && board}
  <div class="dialog-layer" role="presentation">
    <button class="dialog-scrim" aria-label={t('Close card dialog')} onclick={() => void closeCardDialog()}></button>
    <div
      use:modalFocus={{ onDismiss: () => void closeCardDialog() }}
      class="dialog kanban-dialog card-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-dialog-title"
      aria-busy={cardDialogBusy}
    >
      <header>
        <div class="dialog-title">
          <Edit3 size={19} />
          <h2 id="card-dialog-title">{t('Edit card')}</h2>
        </div>
        <button class="icon-button" aria-label={t('Close')} title={t('Close')} onclick={() => void closeCardDialog()}
          ><X size={18} /></button
        >
      </header>
      <form
        class="dialog-form"
        onsubmit={(event) => {
          event.preventDefault();
          void saveCard();
        }}
      >
        {#if cardError}<p class="kanban-dialog-error" role="alert">{t(cardError)}</p>{/if}
        <label>
          <span class="dialog-field-label">
            <span>{t('Title')}</span>
            {#if cardTitle.length >= 160}<small>{cardTitle.length}/200</small>{/if}
          </span>
          <input data-dialog-initial-focus bind:value={cardTitle} maxlength="200" disabled={cardDialogBusy} required />
        </label>
        <div class="card-description-field">
          <div class="card-description-header">
            <label for="kanban-card-description">{t('Description')}</label>
            {#if editingCardTasks.total > 0}
              <span
                class="kanban-card-tasks"
                class:complete={editingCardTasks.done === editingCardTasks.total}
                aria-label={t('{done} of {total} tasks completed', {
                  done: editingCardTasks.done,
                  total: editingCardTasks.total,
                })}
              >
                <ListChecks size={12} aria-hidden="true" />
                <span>{editingCardTasks.done}/{editingCardTasks.total}</span>
              </span>
            {/if}
            <div class="segmented-control card-desc-tabs" aria-label={t('Editor mode')}>
              <button
                type="button"
                class:active={cardDescMode === 'write'}
                class:liquid-glass-surface={cardDescMode === 'write'}
                aria-pressed={cardDescMode === 'write'}
                disabled={cardDialogBusy}
                onclick={() => {
                  cancelCardPreview();
                  cardDescMode = 'write';
                }}
              >
                <PenLine size={13} aria-hidden="true" />
                <span>{t('Write')}</span>
              </button>
              <button
                type="button"
                class:active={cardDescMode === 'preview'}
                class:liquid-glass-surface={cardDescMode === 'preview'}
                aria-pressed={cardDescMode === 'preview'}
                disabled={cardDialogBusy}
                onclick={() => void renderCardPreview()}
              >
                <Eye size={13} aria-hidden="true" />
                <span>{t('Preview')}</span>
              </button>
            </div>
          </div>
          {#if cardDescMode === 'write'}
            <textarea
              id="kanban-card-description"
              bind:value={cardDescription}
              maxlength="10000"
              rows="7"
              disabled={cardDialogBusy}
              placeholder={t('Optional details (Markdown supported)')}
            ></textarea>
            {#if cardDescription.length >= 8500}
              <small class="dialog-char-count">{cardDescription.length.toLocaleString(i18n.locale)}/10,000</small>
            {/if}
          {:else}
            <div class="card-description-preview markdown-body" aria-busy={cardPreviewLoading}>
              {#if cardPreviewLoading}
                <span class="muted">{t('Rendering...')}</span>
              {:else if cardPreviewError}
                <p class="kanban-dialog-error" role="alert">{t(cardPreviewError)}</p>
                <button type="button" class="secondary-button" onclick={() => void renderCardPreview()}
                  >{t('Retry preview')}</button
                >
              {:else if cardPreviewHtml}
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html cardPreviewHtml}
              {:else}
                <span class="muted">{t('Nothing to preview')}</span>
              {/if}
            </div>
          {/if}
        </div>
        <label>
          <span>{t('Column')}</span>
          <select bind:value={cardColumnId} disabled={cardDialogBusy}>
            {#each board.columns as column (column.id)}
              <option value={column.id}>{column.name}</option>
            {/each}
          </select>
        </label>
        <div class="card-dialog-actions">
          <button
            type="button"
            class="danger-button"
            disabled={cardDialogBusy}
            onclick={() => editingCard && void deleteCard(editingCard, true)}
          >
            <Trash2 size={15} aria-hidden="true" />
            <span>{t('Delete')}</span>
          </button>
          <button type="submit" class="primary-button" disabled={cardDialogBusy || !cardTitle.trim()}>
            {#if cardDialogBusy}<LoaderCircle class="spin" size={16} />{:else}<Check size={16} />{/if}
            {t('Save card')}
          </button>
        </div>
      </form>
      <ConfirmDialog bind:this={dialogConfirmation} />
    </div>
  </div>
{/if}
