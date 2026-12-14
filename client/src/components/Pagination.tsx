interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
}

export default function Pagination({ page, pageSize, total, onChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  function go(next: number) {
    const clamped = Math.min(Math.max(1, next), totalPages);
    if (clamped !== page) onChange(clamped);
  }

  const buttons: number[] = [];
  const windowSize = 5;
  let from = Math.max(1, page - Math.floor(windowSize / 2));
  let to = Math.min(totalPages, from + windowSize - 1);
  from = Math.max(1, to - windowSize + 1);
  for (let i = from; i <= to; i += 1) buttons.push(i);

  return (
    <div className="pagination">
      <span className="muted">
        Showing {start}–{end} of {total}
      </span>
      <div className="pagination-controls">
        <button className="btn btn-sm" type="button" disabled={page <= 1} onClick={() => go(page - 1)}>
          Prev
        </button>
        {buttons.map((n) => (
          <button
            key={n}
            type="button"
            className={`btn btn-sm ${n === page ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => go(n)}
          >
            {n}
          </button>
        ))}
        <button
          className="btn btn-sm"
          type="button"
          disabled={page >= totalPages}
          onClick={() => go(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function paginateItems<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    page: safePage,
    totalPages,
    slice: items.slice(start, start + pageSize),
  };
}
