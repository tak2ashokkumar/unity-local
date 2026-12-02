import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, switchMap, takeUntil } from 'rxjs/operators';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { deviceTypes } from '../../orchestration-tasks/orchestration-task-execute/orchestration-task-execute.service';
import { InventoryGroupRule, InventoryGroupRules, OrchestrationTarget, OrchestrationTargetGroup } from '../orchestration-target-groups.type';
import { OrchestrationTargetGroupsService } from '../orchestration-target-groups.service';

@Component({
  selector: 'orchestration-target-group-crud',
  templateUrl: './orchestration-target-group-crud.component.html',
  styleUrls: ['./orchestration-target-group-crud.component.scss'],
  providers: [OrchestrationTargetGroupsService]
})
export class OrchestrationTargetGroupCrudComponent implements OnInit, OnDestroy {
  private ngUnsubscribe = new Subject<void>();
  private inventorySearch = new Subject<string>();
  targetGroupId: string;
  form: FormGroup;
  selectedTargets: OrchestrationTarget[] = [];
  inventoryResults: OrchestrationTarget[] = [];
  inventorySearchTerm = '';
  inventoryLoading = false;
  inventorySearchFailed = false;
  dynamicRules: InventoryGroupRule[] = [this.createRule()];
  tags: any[] = [];
  deviceTypes = deviceTypes;
  cloudAccounts: any[] = [];
  matchMode: 'ALL' | 'ANY' = 'ALL';
  previewLoading = false;
  rulesError = '';
  submitted = false;
  serverErrors: any = {};

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private service: OrchestrationTargetGroupsService,
    private spinner: AppSpinnerService,
    private notification: AppNotificationService
  ) {
    this.form = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(128)]],
      description: [''],
      group_type: ['STATIC'],
      is_active: [true]
    });
  }

  ngOnInit(): void {
    this.configureInventorySearch();
    this.loadTags();
    this.loadCloudAccounts();
    this.route.paramMap.pipe(takeUntil(this.ngUnsubscribe)).subscribe((params: ParamMap) => {
      this.targetGroupId = params.get('target-groupId');
      if (this.targetGroupId) this.loadTargetGroup();
    });
  }

  ngOnDestroy(): void {
    this.spinner.stop('main');
    this.ngUnsubscribe.next();
    this.ngUnsubscribe.complete();
  }

  private configureInventorySearch(): void {
    this.inventorySearch.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap(term => {
        this.inventorySearchTerm = term.trim();
        this.inventorySearchFailed = false;
        if (this.inventorySearchTerm.length < 2) {
          this.inventoryLoading = false;
          return of([]);
        }
        this.inventoryLoading = true;
        return this.service.searchInventory(this.inventorySearchTerm).pipe(
          catchError(() => {
            this.inventorySearchFailed = true;
            return of([]);
          })
        );
      }),
      takeUntil(this.ngUnsubscribe)
    ).subscribe((response: any) => {
      const results = Array.isArray(response) ? response : response?.results || [];
      this.inventoryResults = results.filter(target => !!target?.uuid);
      this.inventoryLoading = false;
    });
  }

  onInventorySearch(term: string): void {
    this.inventoryLoading = term.trim().length >= 2;
    this.inventorySearch.next(term);
  }

  private loadTargetGroup(): void {
    this.spinner.start('main');
    this.service.getTargetGroup(this.targetGroupId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(group => {
        this.form.patchValue(group);
        this.selectedTargets = group.targets || [];
        this.matchMode = group.rules?.match || 'ALL';
        this.dynamicRules = group.rules?.conditions?.length
          ? group.rules.conditions
          : [this.createRule()];
        this.spinner.stop('main');
      }, () => {
        this.spinner.stop('main');
        this.notification.error(new Notification('Failed to get inventory group details.'));
        this.goBack();
      });
  }

  targetIdentity(target: OrchestrationTarget): string {
    return `${target.ctype_id || ''}:${target.uuid}`;
  }

  isSelected(target: OrchestrationTarget): boolean {
    const identity = this.targetIdentity(target);
    return this.selectedTargets.some(item => this.targetIdentity(item) === identity);
  }

  addTarget(target: OrchestrationTarget): void {
    if (!this.isSelected(target)) this.selectedTargets.push(target);
  }

  addAllResults(): void {
    this.inventoryResults.forEach(target => this.addTarget(target));
  }

  removeTarget(target: OrchestrationTarget): void {
    const identity = this.targetIdentity(target);
    this.selectedTargets = this.selectedTargets.filter(item => this.targetIdentity(item) !== identity);
  }

  get isDynamic(): boolean {
    return this.form.get('group_type').value === 'DYNAMIC';
  }

  onGroupTypeChange(): void {
    this.selectedTargets = [];
    this.rulesError = '';
  }

  createRule(): InventoryGroupRule {
    return { field: 'name', operator: 'contains', value: '' };
  }

  onRuleFieldChange(rule: InventoryGroupRule): void {
    const categoricalFields: InventoryGroupRule['field'][] = ['tag', 'device_type', 'cloud_account'];
    rule.operator = categoricalFields.includes(rule.field) ? 'equals' : 'contains';
    rule.value = '';
  }

  private loadTags(): void {
    this.service.getTags().pipe(takeUntil(this.ngUnsubscribe)).subscribe(response => {
      this.tags = Array.isArray(response) ? response : response?.results || [];
    }, () => {
      this.notification.error(new Notification('Failed to fetch Tags. Please try again later.'));
    });
  }

  private loadCloudAccounts(): void {
    this.service.getCloudAccounts().pipe(takeUntil(this.ngUnsubscribe)).subscribe(response => {
      this.cloudAccounts = Array.isArray(response) ? response : response?.results || [];
    }, () => {
      this.notification.error(new Notification('Failed to fetch Cloud Accounts. Please try again later.'));
    });
  }

  addRule(): void {
    this.dynamicRules.push(this.createRule());
  }

  removeRule(index: number): void {
    this.dynamicRules.splice(index, 1);
    if (!this.dynamicRules.length) this.dynamicRules.push(this.createRule());
  }

  buildRules(): InventoryGroupRules {
    return {
      all_inventory: false,
      match: this.matchMode,
      conditions: this.dynamicRules.map(rule => ({
        ...rule,
        value: (rule.value || '').trim()
      }))
    };
  }

  validateRules(): boolean {
    this.rulesError = '';
    if (!this.isDynamic) return true;
    if (!this.dynamicRules.length || this.dynamicRules.some(rule => !(rule.value || '').trim())) {
      this.rulesError = 'Enter a value for every rule.';
      return false;
    }
    return true;
  }

  previewDynamicInventory(): void {
    if (!this.validateRules()) return;
    this.previewLoading = true;
    this.service.previewDynamicInventory(this.buildRules())
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(response => {
        this.selectedTargets = response.targets || [];
        this.previewLoading = false;
      }, (error: HttpErrorResponse) => {
        this.previewLoading = false;
        this.rulesError = error.error?.rules?.[0] || 'Unable to preview matching inventory.';
      });
  }

  save(): void {
    this.submitted = true;
    this.serverErrors = {};
    if (this.form.invalid || !this.validateRules() || (!this.isDynamic && !this.selectedTargets.length)) {
      this.form.markAllAsTouched();
      return;
    }

    const payload: OrchestrationTargetGroup = {
      ...this.form.getRawValue(),
      rules: this.isDynamic ? this.buildRules() : {},
      targets: this.isDynamic ? [] : this.selectedTargets
    };
    this.spinner.start('main');
    this.service.saveTargetGroup(payload, this.targetGroupId)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(() => {
        this.spinner.stop('main');
        this.notification.success(new Notification(
          `Target group ${this.targetGroupId ? 'updated' : 'added'} successfully.`
        ));
        this.goBack();
      }, (error: HttpErrorResponse) => {
        this.spinner.stop('main');
        this.serverErrors = error.error || {};
        this.notification.error(new Notification('Failed to save inventory group. Please check the form.'));
      });
  }

  goBack(): void {
    this.router.navigate(['/unitycloud/inventory-groups']);
  }
}
