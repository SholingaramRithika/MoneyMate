import type { Category } from '../types';
import { getCategoryIcon, UNCATEGORIZED } from '../utils/categoryMeta';
import { cn } from '../utils/format';

interface CategoryTileProps {
  category?: Pick<Category, 'icon' | 'color'>;
  size?: 'sm' | 'md';
  className?: string;
}

/** Icon in a tint of the category colour. Falls back to "Uncategorized" for missing categories. */
export default function CategoryTile({ category, size = 'md', className }: CategoryTileProps) {
  const meta = category ?? UNCATEGORIZED;
  const Icon = getCategoryIcon(meta.icon);
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl',
        size === 'md' ? 'h-10 w-10' : 'h-8 w-8',
        className,
      )}
      style={{ backgroundColor: `${meta.color}1f`, color: meta.color }}
      aria-hidden
    >
      <Icon className={size === 'md' ? 'h-[18px] w-[18px]' : 'h-4 w-4'} />
    </span>
  );
}

export function resolveCategory<T extends Category>(categories: T[], id: string): Pick<Category, 'name' | 'icon' | 'color'> {
  const found = categories.find((c) => c.id === id);
  return found ?? UNCATEGORIZED;
}
