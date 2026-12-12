import type { ReactNode } from 'react';
import { Box, IconButton } from '@mui/material';
import DragIndicatorRounded from '@mui/icons-material/DragIndicatorRounded';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useSettings } from '../store/settings';
import { useI18n } from '../i18n/I18nProvider';

function moveCurrency(code: string, destination: string) {
  const { targets, setTargets } = useSettings.getState();
  const from = targets.indexOf(code);
  const to = targets.indexOf(destination);
  if (from >= 0 && to >= 0 && from !== to) {
    setTargets(arrayMove(targets, from, to));
  }
}

export function CurrencySortContext({
  items,
  children,
}: {
  items: string[];
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (over) moveCurrency(String(active.id), String(over.id));
      }}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

export function SortableCurrencyRow({
  code,
  symbol,
  children,
}: {
  code: string;
  symbol: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const sortable = useSortable({ id: code });
  return (
    <Box
      component="li"
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
      sx={{
        display: 'flex',
        alignItems: 'center',
        bgcolor: 'background.paper',
        position: 'relative',
        zIndex: sortable.isDragging ? 1 : 'auto',
        boxShadow: sortable.isDragging ? 3 : 0,
      }}
    >
      {sortable.items.length > 1 && (
        <IconButton
          ref={sortable.setActivatorNodeRef}
          {...sortable.attributes}
          {...sortable.listeners}
          aria-label={t('drag') + ' ' + symbol}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          onKeyDown={(event) => {
            if (
              event.altKey &&
              (event.key === 'ArrowUp' || event.key === 'ArrowDown')
            ) {
              event.preventDefault();
              const next =
                sortable.items[
                  sortable.index + (event.key === 'ArrowUp' ? -1 : 1)
                ];
              if (next !== undefined) moveCurrency(code, String(next));
            } else {
              sortable.listeners?.onKeyDown?.(event);
            }
          }}
          sx={{
            width: 44,
            height: 44,
            flexShrink: 0,
            color: 'text.secondary',
            touchAction: 'none',
            cursor: sortable.isDragging ? 'grabbing' : 'grab',
          }}
        >
          <DragIndicatorRounded fontSize="small" />
        </IconButton>
      )}
      {children}
    </Box>
  );
}
