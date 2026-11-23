import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { SDWAN_DEFAULT_PAGE_SIZE, SDWAN_PAGE_SIZES, SDWAN_TABLE_EMPTY } from '../sdwan-dashboard.const';
import { SdwanCell, SdwanColumn } from '../sdwan-dashboard.type';

interface PreparedRow {
  id: number;
  row: any;
  cells: SdwanCell[];
  /** Lower-cased text of every cell, for the section search. */
  text: string;
}

/**
 * Section table (mockup table view): search, sortable headers, sticky header with scroll,
 * page sizes 5 / 10 / 12 / 25 / 50 (default 12) and the shared table-pager.
 * The first column and columns marked sortable:false are not sortable, as in the mockup.
 */
@Component({
  selector: 'sdwan-data-table',
  templateUrl: './sdwan-data-table.component.html',
  styleUrls: ['./sdwan-data-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SdwanDataTableComponent implements OnChanges, OnDestroy {
  @Input() columns: SdwanColumn[] = [];
  @Input() rows: any[] = [];
  @Input() searchPlaceholder = 'Search...';

  readonly pageSizes = SDWAN_PAGE_SIZES;
  readonly emptyText = SDWAN_TABLE_EMPTY;

  searchText = '';
  sortKey = '';
  sortDir: 1 | -1 = 1;
  pageNo = 1;
  pageSize = SDWAN_DEFAULT_PAGE_SIZE;

  matched: PreparedRow[] = [];
  pageRows: PreparedRow[] = [];
  sortIndex = -1;
  firstEntry = 0;
  lastEntry = 0;

  private prepared: PreparedRow[] = [];
  private searchTimer: any = null;

  constructor(private cdr: ChangeDetectorRef) { }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.rows || changes.columns) {
      this.prepared = (this.rows || []).map((row, id) => {
        const cells = this.columns.map(c => c.cell(row));
        return { id, row, cells, text: cells.map(c => `${c.text} ${c.caption || ''}`).join(' ').toLowerCase() };
      });
      this.refresh();
    }
  }

  isSortable(col: SdwanColumn, index: number): boolean {
    return index > 0 && col.sortable !== false;
  }

  sortState(col: SdwanColumn): 'asc' | 'desc' | 'none' {
    return this.sortKey === col.key ? (this.sortDir === 1 ? 'asc' : 'desc') : 'none';
  }

  ariaSort(col: SdwanColumn): string {
    const s = this.sortState(col);
    return s === 'asc' ? 'ascending' : s === 'desc' ? 'descending' : 'none';
  }

  onSort(col: SdwanColumn, index: number): void {
    if (!this.isSortable(col, index)) {
      return;
    }
    this.sortDir = this.sortKey === col.key ? (this.sortDir === 1 ? -1 : 1) : 1;
    this.sortKey = col.key;
    this.pageNo = 1;
    this.refresh();
  }

  onSearch(value: string): void {
    this.searchText = value;
    clearTimeout(this.searchTimer);
    // Debounced like the mockup.
    this.searchTimer = setTimeout(() => {
      this.pageNo = 1;
      this.refresh();
      this.cdr.markForCheck();
    }, 140);
  }

  onPageSize(size: string): void {
    this.pageSize = +size;
    this.pageNo = 1;
    this.refresh();
  }

  onPage(pageNo: number): void {
    this.pageNo = pageNo;
    this.refresh();
  }

  trackById(_i: number, row: PreparedRow): number {
    return row.id;
  }

  trackByKey(_i: number, col: SdwanColumn): string {
    return col.key;
  }

  private refresh(): void {
    const q = this.searchText.trim().toLowerCase();
    let rows = q ? this.prepared.filter(r => r.text.includes(q)) : this.prepared;
    this.sortIndex = this.columns.findIndex(c => c.key === this.sortKey);
    if (this.sortIndex >= 0) {
      const col = this.columns[this.sortIndex];
      const value = (r: PreparedRow) => col.sortValue ? col.sortValue(r.row) : r.row[col.key];
      rows = [...rows].sort((a, b) => compare(value(a), value(b)) * this.sortDir);
    }
    this.matched = rows;
    const pages = Math.max(1, Math.ceil(rows.length / this.pageSize));
    this.pageNo = Math.min(Math.max(1, this.pageNo), pages);
    const start = (this.pageNo - 1) * this.pageSize;
    this.pageRows = rows.slice(start, start + this.pageSize);
    this.firstEntry = rows.length ? start + 1 : 0;
    this.lastEntry = Math.min(start + this.pageSize, rows.length);
  }
}

/** Numbers numerically, everything else as natural text; empty values last. */
function compare(a: any, b: any): number {
  const emptyA = a == null || a === '';
  const emptyB = b == null || b === '';
  if (emptyA || emptyB) {
    return emptyA === emptyB ? 0 : (emptyA ? 1 : -1);
  }
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}
