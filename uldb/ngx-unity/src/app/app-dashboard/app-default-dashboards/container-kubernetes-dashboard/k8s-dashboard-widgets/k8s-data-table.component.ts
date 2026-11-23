import { ChangeDetectionStrategy, Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { ColumnSortedEvent } from 'src/app/shared/table-functionality/sortable-column/sort.service';
import { K8S_PAGE_SIZES } from '../container-kubernetes-dashboard.const';
import { K8sCell, K8sTableColumn, K8sTableRow, K8sTableWidget } from '../container-kubernetes-dashboard.type';

/**
 * Client-side searchable / sortable / paginated table over pre-built rows,
 * reusing the shared search-box, sortableTable, table-entries, table-pager
 * and table-page-size building blocks.
 */
@Component({
  selector: 'k8s-data-table',
  templateUrl: './k8s-data-table.component.html',
  styleUrls: ['./k8s-data-table.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class K8sDataTableComponent implements OnChanges {
  @Input() columns: K8sTableColumn[] = [];
  @Input() widget: K8sTableWidget;
  /** Column keys matched by the search box. */
  @Input() searchKeys: string[] = [];
  @Input() searchPlaceholder = 'Search...';

  readonly pageSizes = K8S_PAGE_SIZES;
  searchText = '';
  searchValue = '';
  sortColumn = '';
  sortDirection: '' | 'asc' | 'desc' = '';
  pageNo = 1;
  pageSize = K8S_PAGE_SIZES[0];

  matchedCount = 0;
  pageRows: K8sTableRow[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.widget) {
      this.refresh();
    }
  }

  onSearched(value: string): void {
    this.searchText = value || '';
    this.searchValue = this.searchText.trim().toLowerCase();
    this.pageNo = 1;
    this.refresh();
  }

  onSorted(event: ColumnSortedEvent): void {
    this.sortColumn = event.sortColumn;
    this.sortDirection = event.sortDirection === 'desc' ? 'desc' : 'asc';
    this.pageNo = 1;
    this.refresh();
  }

  onPageChange(pageNo: number): void {
    this.pageNo = pageNo;
    this.refresh();
  }

  onPageSizeChange(pageSize: number): void {
    this.pageSize = pageSize;
    this.pageNo = 1;
    this.refresh();
  }

  sortDirectionOf(column: K8sTableColumn): string {
    return this.sortColumn === column.key ? this.sortDirection : '';
  }

  trackByRow(_index: number, row: K8sTableRow): string {
    return row.id;
  }

  trackByColumn(_index: number, column: K8sTableColumn): string {
    return column.key;
  }

  usageClass(cell: K8sCell): string {
    const p = cell.percent ?? 0;
    return p > 85 ? 'bg-danger' : (p >= 50 ? 'bg-warning' : 'bg-success');
  }

  private refresh(): void {
    let rows = this.widget?.rows || [];
    if (this.searchValue) {
      const keys = this.searchKeys.length ? this.searchKeys : [this.columns[0]?.key];
      rows = rows.filter(row => keys.some(k => {
        const cell = row.cells[k];
        return !!cell && `${cell.text} ${cell.caption || ''}`.toLowerCase().includes(this.searchValue);
      }));
    }
    if (this.sortColumn && this.sortDirection) {
      const dir = this.sortDirection === 'asc' ? 1 : -1;
      const key = this.sortColumn;
      const value = (row: K8sTableRow) => {
        const cell = row.cells[key];
        return cell ? (cell.sort !== undefined ? cell.sort : cell.text) : '';
      };
      rows = [...rows].sort((a, b) => {
        const av = value(a);
        const bv = value(b);
        const cmp = typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
        return cmp * dir;
      });
    }
    this.matchedCount = rows.length;
    const pages = Math.max(1, Math.ceil(rows.length / this.pageSize));
    this.pageNo = Math.min(Math.max(1, this.pageNo), pages);
    const start = (this.pageNo - 1) * this.pageSize;
    this.pageRows = rows.slice(start, start + this.pageSize);
  }
}
