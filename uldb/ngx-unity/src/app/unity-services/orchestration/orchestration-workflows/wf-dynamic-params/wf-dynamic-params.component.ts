import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnChanges,
  OnInit,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import {
  NodeDetailsArrayModel,
  nodeTypes,
} from '../orchestration-agentic-workflow-container/orchestration-agentic-workflow-container.type';
import { WfDynamicParamsService } from './wf-dynamic-params.service';
import { map, switchMap, takeUntil } from 'rxjs/operators';
import { Observable, Subject, Subscription, timer } from 'rxjs';
import { AppNotificationService } from 'src/app/shared/app-notification/app-notification.service';
import { Notification } from 'src/app/shared/app-notification/notification.type';
import { AppSpinnerService } from 'src/app/shared/app-spinner/app-spinner.service';
import { cloneDeep as _clone } from 'lodash-es';
import { TitleCasePipe } from '@angular/common';
import { AimlRulesService } from 'src/app/unity-services/aiml-event-mgmt/aiml-rules/aiml-rules.service';
import { UserGroupType } from 'src/app/shared/SharedEntityTypes/user-mgmt.type';
import { WfDynamicContainerService } from '../wf-dynamic-container/wf-dynamic-container.service';
import { aimlTriggerData, ApiField, ApiSchema, ApiTab, ApiValidator, ApiVisibleWhen, chatData, DynamicField, DynamicSchema, DynamicTab, DynamicValidator, DynamicVisibleWhen, itsmTriggerData, manualData, scheduleData, TargetSelectionOptionsApi, taskNodeData, webhookData } from './wf-dynamic-params.type';
import { HttpClient, HttpParams } from '@angular/common/http';
import { NgSelectComponent } from '@ng-select/ng-select';
import { UnityScheduleService } from 'src/app/shared/unity-schedule/unity-schedule.service';
import { IMultiSelectSettings } from 'src/app/shared/multiselect-dropdown/types';
import { QueryBuilderComponent } from 'src/app/shared/query-builder/query-builder.component';
import { QueryBuilderConfig, QueryBuilderClassNames, RuleSet } from 'src/app/shared/query-builder/query-builder.interfaces';
import { queryBuilderClassNames } from 'src/app/unity-setup/unity-setup-notification-group/unity-setup-notification-group-crud/unity-setup-notification-group-crud.service';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { CONDITION_SUB_FIELDS_CONFIG, CONDITION_VALIDATION_MESSAGES, DATA_TYPE_OPTIONS, DataType, DynamicFieldMeta, getDefaultOperator, getValueInputKind, isGroupComplete, normalizeDataType, OPERATORS_BY_DATA_TYPE, resolveEndpointTemplate, SelectOption } from './condition-builder.constants';
import { environment } from 'src/environments/environment';
import { OrchestrationExecutionsWorkflowLogsService } from '../../orchestration-executions/orchestration-executions-workflow-logs/orchestration-executions-workflow-logs.service';
@Component({
  selector: 'wf-dynamic-params',
  templateUrl: './wf-dynamic-params.component.html',
  styleUrls: ['./wf-dynamic-params.component.scss'],
  providers: [WfDynamicParamsService, AimlRulesService, OrchestrationExecutionsWorkflowLogsService],
})
export class WfDynamicParamsComponent implements OnInit {

  private ngUnsubscribe = new Subject();
  private targetSelectionOptions = new WeakMap<DynamicField, Record<string, any[]>>();
  private targetSelectionLoading = new WeakMap<DynamicField, Record<string, boolean>>();
  private targetSelectionErrors = new WeakMap<DynamicField, Record<string, string>>();
  private targetSelectionFetched = new WeakMap<DynamicField, Record<string, boolean>>();
  private targetSelectionModeValues = new WeakMap<FormGroup, Record<string, any>>();
  private targetSelectionRequests = new Map<string, Subscription>();
  contextVarHeader: boolean = false;
  middlePanelLogo: string = '';
  onClose!: (data: any, modalState?: { action?: 'save' | 'test' }) => void;
  updatedFormDatas: any;

  createTicketForm!: FormGroup;

  updateTicketForm!: FormGroup;

  commentInTicketForm!: FormGroup;

  getTicketForm!: FormGroup;

  contextVars = [
    { key: 'workflow_id', value: '{{ sys.workflow_id }}' },
    { key: 'workflow_name', value: '{{ sys.workflow_name }}' },
    { key: 'execution_id', value: '{{ sys.execution_id }}' },
    { key: 'execution_user', value: '{{ sys.execution_user }}' },
    { key: 'now', value: "{{ now | strftime('%Y-%m-%dT%H:%M:%SZ') }}" },
    { key: 'today', value: "{{ today | strftime('%Y-%m-%d') }}" },
    {
      key: 'yesterday',
      value: "{{ (today - timedelta(days=1)) | strftime('%Y-%m-%d') }}",
    },
  ];

  private readonly minSidePanelWidth = 240;
  private readonly defaultOutputPanelWidth = 360;
  private readonly maxSidePanelWidth = 540;
  private readonly minMiddlePanelWidth = 360;

  activeTab;
  nodeId: number;
  nodeData: NodeDetailsArrayModel;
  connectedNodes = [];
  modalName: string;
  accordionState: { [nodeId: number]: boolean } = {};
  propertiesForm: FormGroup;
  isPromptExpanded = false;
  inputPanelWidth = this.minSidePanelWidth;
  outputPanelWidth = this.defaultOutputPanelWidth;
  collapsedPanelWidth = 38;
  inputPanelCollapsed = false;
  outputPanelCollapsed = false;
  expandedLabel;
  expandedFormControlName;
  tableListOptions = [];
  getTicketKeyList = [];
  commentFieldsList = [];
  updateTicketList = [];
  realTimeData;
  nodeOutput;
  workflowVarsData;
  workflowVarHeader: boolean = false;
  aimlData;
  triggerTypes = [
    'Manual Trigger',
    'Schedule Trigger',
    'Chat Trigger',
    'ITSM Event Trigger',
    'Webhook Trigger',
    'AIML Event Trigger'
  ];

  userGroups: UserGroupType[] = [];
  userList: string[] = [];

  private resizingSidePanel: 'input' | 'output' | null = null;
  private resizeStartX = 0;
  private resizeStartWidth = 0;
  private outputPanelWidthBeforeInputCollapse: number | null = null;

  nodeForm: FormGroup = this.fb.group({});
  dynamicSchema: DynamicSchema = { tabs: [] };
  isSchemaLoading = false;
  schemaLoadError = '';

  get isModalLoading(): boolean {
    return this.isSchemaLoading;
  }

  get modalLoadingText(): string {
    return 'Loading node properties...';
  }

  formErrors: any = {};
  validationMessages: any = {};

  initialValues: Record<string, any> = {};
  private subscriptions: Subscription[] = [];
  dynamicOptionStore: Record<string, any[]> = {};
  dynamicOptionLoading: Record<string, boolean> = {};
  dynamicOptionErrors: Record<string, string> = {};
  private selectOptionViews = new WeakMap<DynamicField, { source: any[]; selection?: any; options: any[] }>();
  private remoteOptionSearches = new Map<string, { term: string; cacheKey: string; dropdown?: NgSelectComponent; subscription?: Subscription }>();

  queryBuilderConfig: QueryBuilderConfig;
  queryBuilderClassNames: QueryBuilderClassNames = queryBuilderClassNames;
  @ViewChild('queryBuilder') queryBuilder: QueryBuilderComponent;
  tagsAutocompleteItems: string[] = [];
  currentRuleSetValue: RuleSet;
  allowRuleset: boolean = true;
  allowCollapse: boolean = false;
  persistValueOnFieldChange: boolean = false;
  onSave!: (data: any, modalState?: any) => void;

  expandedHighlightSource: string | null = null;
  expandedPreviewMarkdown = '';
  expandedPreviewTokens: { marker: string; text: string; className: string }[] = [];

  @ViewChild('nameInput') nameInput!: ElementRef;
  expandedNodes = new Set<any>();
  isViewMode;
  isNameEditing = false;
  editName = '';
  fieldModes: Record<string, 'normal' | 'expression'> = {};
  fieldValues: Record<string, { normal?: any; expression?: string }> = {};
  private fieldFormIds = new WeakMap<FormGroup, string>();
  private dynamicOptionComparators = new WeakMap<DynamicField, (left: any, right: any) => boolean>();
  private nextFieldFormId = 0;

  //condition builder 
  conditionTree: any = {
    type: 'group',
    condition: 'AND',
    children: []
  };
  conditionFieldMetaStore: Record<string, DynamicFieldMeta[]> = {};
  //


  outputView: 'table' | 'tree' | 'json' | 'chart' = 'table';
  outputChartData: any;
  isChartOutputNode = false;
  outputKind: 'empty' | 'text' | 'array' | 'object' = 'empty';
  outputValue: any;
  outputStringValue = '';
  outputError: any = '';
  outputTreeNodes: any[] = [];
  outputSchemaFields: any[] = [];
  outputTableCols: string[] = [];
  outputTableRows: Record<string, any>[] = [];

  multiselectProperties: IMultiSelectSettings = {
    "isSimpleArray": false,
    "lableToDisplay": 'label',
    "enableSearch": true,
    "checkedStyle": 'fontawesome',
    "buttonClasses": 'btn btn-default btn-block',
    "dynamicTitleMaxItems": 1,
    "displayAllSelectedText": true,
    "showCheckAll": true,
    "showUncheckAll": true,
    "selectAsObject": false,
    "keyToSelect": 'value',
  }

  aiIcon = `${environment.assetsUrl}external-brand/workflow/LLM.svg`;

  // Track which field/form is currently expanded to full-modal view
  expandedField: DynamicField | null = null;
  expandedForm: FormGroup | null = null;

  constructor(
    public bsModalRef: BsModalRef,
    private fb: FormBuilder,
    private svc: WfDynamicParamsService,
    private containerSvc: WfDynamicContainerService,
    private notification: AppNotificationService,
    private spinner: AppSpinnerService,
    private el: ElementRef<HTMLElement>,
    private cdr: ChangeDetectorRef,
    private titleCasePipe: TitleCasePipe,
    private http: HttpClient,
    private scheduleSvc: UnityScheduleService,
    private workflowLogsService: OrchestrationExecutionsWorkflowLogsService,
  ) { }

  ngOnInit(): void {
    console.log('INIT CONFIG', this.nodeData?.config);
    this.initializeDetails();
    const apiSchema = this.nodeData?.config;
    // const apiSchema = manualData;

    const initialValues = Object.keys(this.initialValues || {}).length > 0 ? this.initialValues : this.extractInitialValues(this.nodeData?.config ?? {});
    console.log('INITIAL VALUES', initialValues);
    this.loadDynamicSchema(apiSchema, initialValues);
    this.nodeId = this.nodeData?.isTool ? this.nodeData?.tool_id.split('-')[1] : this.nodeData?.node_id;
    console.log(this.workflowVarsData)
    this.getConnectedNodes();
    this.middlePanelLogo = this.containerSvc.getNewCenterImageUrl(
      this.nodeData.icon_path
    );
    console.log('>>>>>>>>>>>', this.nodeData);
    console.log('*****************real  time*********', this.realTimeData)
    this.changeTab(this.modalName ? this.modalName : 'properties');
    this.getOutputOfNode();
  }

  private extractInitialValues(config: Record<string, any>): Record<string, any> {
    const result: Record<string, any> = {};
    for (const tabValues of Object.values(config ?? {})) {
      if (tabValues && typeof tabValues === 'object' && !Array.isArray(tabValues)) {
        Object.assign(result, tabValues);
      }
    }
    return result;
  }

  ngOnDestroy() {
    this.stopSidePanelResize();
    this.clearRemoteOptionSearches();
    this.connectedNodes = [];
    this.subscriptions.forEach(s => s.unsubscribe());
  }

  applyNodeConfiguration(nodeData: NodeDetailsArrayModel, initialValues: Record<string, any>): void {
    this.nodeData = nodeData;
    this.initialValues = initialValues || {};
    this.schemaLoadError = '';
    this.initializeDetails();
    this.loadDynamicSchema(this.nodeData?.config as ApiSchema, this.initialValues);
    this.isSchemaLoading = false;
    this.cdr.detectChanges();
  }

  showSchemaLoadError(): void {
    this.isSchemaLoading = false;
    this.schemaLoadError = 'Unable to load node properties. Close the modal and try again.';
    this.cdr.detectChanges();
  }

  closeOrSaveModal(): void {
    if (this.isViewMode) {
      this.bsModalRef.hide();
      return;
    }
    if (this.isSchemaLoading || this.schemaLoadError) {
      this.bsModalRef.hide();
      return;
    }
    this.save('save');
  }

  startEdit() {
    this.editName = this.nodeData?.name ?? '';
    this.isNameEditing = true;
    // focus after *ngIf renders the input
    setTimeout(() => this.nameInput.nativeElement.focus(), 0);
  }

  saveName() {
    if (this.editName.trim()) {
      this.nodeData!.name = this.editName.trim();
    }
    this.isNameEditing = false;
  }

  cancelEdit() {
    this.isNameEditing = false;
  }

  changeTab(val: string) {
    this.activeTab = val;
    this.cdr.detectChanges();
  }

  toggleInputPanel(): void {
    this.inputPanelCollapsed = !this.inputPanelCollapsed;

    if (this.inputPanelCollapsed) {
      this.outputPanelWidthBeforeInputCollapse = this.outputPanelWidth;
      this.outputPanelWidth = this.getSidePanelMaxWidth('output');
    } else if (this.outputPanelWidthBeforeInputCollapse !== null) {
      this.outputPanelWidth = this.outputPanelWidthBeforeInputCollapse;
      this.outputPanelWidthBeforeInputCollapse = null;
    }
  }

  toggleOutputPanel(): void {
    this.outputPanelCollapsed = !this.outputPanelCollapsed;
  }

  startInputPanelResize(event: MouseEvent): void {
    if (this.inputPanelCollapsed) return;
    this.startSidePanelResize(event, 'input');
  }

  startOutputPanelResize(event: MouseEvent): void {
    if (this.outputPanelCollapsed) return;
    this.startSidePanelResize(event, 'output');
  }

  private startSidePanelResize(event: MouseEvent, panel: 'input' | 'output'): void {
    event.preventDefault();
    event.stopPropagation();

    this.resizingSidePanel = panel;
    this.resizeStartX = event.clientX;
    this.resizeStartWidth = panel === 'input' ? this.inputPanelWidth : this.outputPanelWidth;
    this.el.nativeElement.classList.add('panel-resizing');

    document.addEventListener('mousemove', this.resizeSidePanel);
    document.addEventListener('mouseup', this.stopSidePanelResize);
  }

  private resizeSidePanel = (event: MouseEvent): void => {
    if (!this.resizingSidePanel) return;

    const delta = event.clientX - this.resizeStartX;
    const nextWidth = this.resizingSidePanel === 'input'
      ? this.resizeStartWidth + delta
      : this.resizeStartWidth - delta;
    const width = this.clampSidePanelWidth(nextWidth);

    if (this.resizingSidePanel === 'input') {
      this.inputPanelWidth = width;
    } else {
      this.outputPanelWidth = width;
    }
  };

  private stopSidePanelResize = (): void => {
    this.resizingSidePanel = null;
    this.el.nativeElement.classList.remove('panel-resizing');
    document.removeEventListener('mousemove', this.resizeSidePanel);
    document.removeEventListener('mouseup', this.stopSidePanelResize);
  };

  private clampSidePanelWidth(width: number): number {
    if (!this.resizingSidePanel) return width;

    const maxWidth = this.getSidePanelMaxWidth(this.resizingSidePanel);

    return Math.max(this.minSidePanelWidth, Math.min(width, maxWidth));
  }

  private getSidePanelMaxWidth(panel: 'input' | 'output'): number {
    const hostWidth = this.el.nativeElement.getBoundingClientRect().width || 750;

    if (panel === 'output' && this.inputPanelCollapsed) {
      return Math.max(this.minSidePanelWidth, hostWidth * 0.75);
    }

    const otherPanelWidth = panel === 'input'
      ? (this.isPromptExpanded ? 0 : this.outputPanelCollapsed ? this.collapsedPanelWidth : this.outputPanelWidth)
      : (this.inputPanelCollapsed ? this.collapsedPanelWidth : this.inputPanelWidth);
    const maxFromLayout = hostWidth - otherPanelWidth - this.minMiddlePanelWidth;

    return Math.max(this.minSidePanelWidth, Math.min(this.maxSidePanelWidth, maxFromLayout));
  }

  ngAfterViewInit() {
    const host = this.el.nativeElement;
    const left = host.querySelector(
      'unity_schedule .col-2-w'
    ) as HTMLElement | null;
    const right = host.querySelector(
      'unity_schedule .col-8-w'
    ) as HTMLElement | null;

    if (left) {
      left.style.flex = '0 0 16%';
      left.style.maxWidth = '16%';
      left.style.width = '16%';
    }
    if (right) {
      right.style.flex = '0 0 84%';
      right.style.maxWidth = '84%';
      right.style.width = '84%';
    }
  }

  hasRealTimeData(): boolean {
    // return !!this.realTimeData && Object.keys(this.realTimeData).length > 0;
    return false;
  }

  initializeDetails() {
    this.editName = this.nodeData.name;
    const scheduleMeta =
      this.initialValues?.unity_schedule ??
      this.nodeData?.formData?.properties?.unity_schedule ??
      this.nodeData?.config?.properties?.unity_schedule ??
      this.nodeData?.config?.config?.properties?.unity_schedule ??
      this.nodeData?.config?.schedule_meta ??
      this.nodeData?.config?.config?.schedule_meta;

    this.scheduleSvc.addOrEdit(scheduleMeta ?? null);
  }

  getConnectedNodes() {
    console.log('connected nodes>>>', this.connectedNodes);
    if (!this.connectedNodes.length) return;

    this.connectedNodes =

      this.connectedNodes = this.connectedNodes.map((node) => {

        if (
          node.node_type === nodeTypes.ManualTrigger ||
          node.node_type === nodeTypes.ScheduleTrigger ||
          node.node_type === nodeTypes.OnChatMessageTrigger
        ) {
          const inputParams =
            node?.properties?.input_params ??
            node?.formData?.properties?.input_params ??
            node?.config?.properties?.input_params ??
            node?.config?.config?.properties?.input_params ??
            [];
          const outputParams: any[] = inputParams
            .filter((param: any) => param?.param_name)
            .map((param: any) => ({
              param_name: param.param_name,
              param_type: param.param_type,
              default_value: param.default_value,
              children: [],
            }));

          if (node.node_type === nodeTypes.OnChatMessageTrigger) {
            outputParams.unshift({
              param_name: 'query',
              children: [],
            });
          }

          return {
            ...node,
            outputTree: this.buildOutputTree({
              status: true,
              output: outputParams,
              error: true,
            }, ''),
          };
        }

        if (node.node_type === nodeTypes.WebhookTrigger) {
          const payload = this.getWebhookPayload(node);

          return {
            ...node,
            outputTree: this.buildOutputTree([
              { param_name: 'status', children: [] },
              {
                param_name: 'output',
                children: [{
                  param_name: 'payload',
                  children: payload,
                }],
              },
              { param_name: 'error', children: [] },
            ], ''),
          };
        }

        if (node.node_type === nodeTypes.ItsmTrigger) {
          const tableUuid = node?.config?.itsm_table;
          const nodeCopy = { ...node };
          const setItsmOutputTree = (fieldNames: string[] = []) => {
            nodeCopy.outputTree = this.buildOutputTree([
              { param_name: 'status', children: [] },
              {
                param_name: 'output',
                children: [
                  { param_name: 'event_type', children: [] },
                  {
                    param_name: 'data',
                    children: ['uuid', 'ticket_id', ...fieldNames].map((key: string) => ({
                      param_name: key,
                      children: [],
                    })),
                  },
                ],
              },
              { param_name: 'error', children: [] },
            ], '');
          };

          setItsmOutputTree();

          if (tableUuid) {
            this.svc.getTableDetails(tableUuid)
              .pipe(takeUntil(this.ngUnsubscribe))
              .subscribe(res => {
                setItsmOutputTree((res?.fields ?? []).map((field: any) => field.field_name));
              });
          }

          return nodeCopy;
        }

        if (node.node_type === nodeTypes.AimlEventTrigger) {
          const aimlType = node?.config?.aiml_type;
          let contextFields: string[] = [];

          if (aimlType === 'Event') contextFields = this.getEventContext();
          if (aimlType === 'Alert') contextFields = this.getAlertContext();
          if (aimlType === 'Condition') contextFields = this.getConditionContext();

          return {
            ...node,
            outputTree: this.buildOutputTree([
              { param_name: 'status', children: [] },
              {
                param_name: 'output',
                children: [
                  { param_name: 'event_type', children: [] },
                  {
                    param_name: 'data',
                    children: contextFields.map((key: string) => ({
                      param_name: key,
                      children: [],
                    })),
                  },
                ],
              },
              { param_name: 'error', children: [] },
            ], ''),
          };
        }

        if (node.node_type === nodeTypes.Loop) {
          return {
            ...node,
            outputTree: [
              { param_name: 'item', path: "item", children: [] },
              { param_name: 'status', path: "status", children: [] },
              { param_name: 'output', path: "output", children: [] },
              { param_name: 'error', path: "error", children: [] },
            ],
          };
        }

        const outputData = node?.output_data;
        const hasExecuted = outputData !== null && outputData !== undefined && (
          typeof outputData !== 'object' || Object.keys(outputData).length > 0
        );

        const ticketNodeTypes = [
          nodeTypes.CreateITSMTicket,
          nodeTypes.GetITSMTicket,
          nodeTypes.UpdateITSMTicket,
          nodeTypes.CommentInITSMTicket,
        ];

        if (ticketNodeTypes.includes(node.node_type)) {
          const nodeCopy = { ...node };
          const declaredOutputNames = (node?.outputs ?? [])
            .map((output: any) => output?.param_name)
            .filter(Boolean);
          const actualOutputTree = hasExecuted
            ? this.buildOutputTree(outputData, '')
            : [];
          const setTicketOutputTree = (fieldNames: string[] = []) => {
            const outputNames = Array.from(new Set([
              'uuid',
              'ticket_id',
              ...declaredOutputNames,
              ...fieldNames,
            ]));

            const outputTree = actualOutputTree.length
              ? this.ensureStandardOutputNodes(actualOutputTree)
              : this.buildOutputTree([
                { param_name: 'status', children: [] },
                { param_name: 'output', children: [] },
                { param_name: 'error', children: [] },
              ], '');
            let outputNode = outputTree.find(item => item.param_name === 'output');
            if (!outputNode) {
              outputNode = { param_name: 'output', path: 'output', children: [] };
              outputTree.push(outputNode);
            }

            outputNames.forEach(param_name => {
              if (!outputNode.children.some(child => child.param_name === param_name)) {
                outputNode.children.push({
                  param_name,
                  path: `output['${param_name}']`,
                  children: [],
                });
              }
            });

            nodeCopy.outputTree = outputTree;
          };

          // UUID and ticket ID stay available for dragging before and after
          // execution, including while table metadata is still loading.
          setTicketOutputTree();

          const tableUuid = this.getConnectedNodeConfigValue(node, 'itsm_table');
          const exposesTableFields = node.node_type !== nodeTypes.CommentInITSMTicket;
          if (tableUuid && exposesTableFields) {
            this.svc.getTableDetails(tableUuid)
              .pipe(takeUntil(this.ngUnsubscribe))
              .subscribe(res => {
                const fieldNames = (res?.fields ?? [])
                  .filter((field: any) => field.field_type !== 'COMMENTS')
                  .map((field: any) => field.field_name)
                  .filter(Boolean);
                setTicketOutputTree(fieldNames);
              });
          }

          return nodeCopy;
        }

        if (!hasExecuted) {
          // Not executed yet: fixed flat skeleton, no nested children
          return {
            ...node,
            outputTree: [
              { param_name: 'status', path: "status", children: [] },
              { param_name: 'output', path: "output", children: [] },
              { param_name: 'error', path: "error", children: [] },
            ],
          };
        }

        // Executed: build real tree from the actual outputs object,
        // skipping any key whose value is null/undefined/empty string
        return {
          ...node,
          outputTree: this.ensureStandardOutputNodes(
            this.buildOutputTree(node?.output_data, '')
          ),
        };
      });
  }

  private ensureStandardOutputNodes(outputTree: any[]): any[] {
    const standardNames = ['status', 'output', 'error'];
    const standardNodes = standardNames.map(param_name =>
      outputTree.find(node => node?.param_name === param_name) || {
        param_name,
        path: param_name,
        children: [],
      }
    );
    const additionalNodes = outputTree.filter(node =>
      !standardNames.includes(node?.param_name)
    );

    return [...standardNodes, ...additionalNodes];
  }

  private getConnectedNodeConfigValue(node: any, key: string): any {
    return node?.formData?.properties?.[key] ??
      node?.formData?.settings?.[key] ??
      node?.config?.properties?.[key] ??
      node?.config?.settings?.[key] ??
      node?.config?.config?.properties?.[key] ??
      node?.config?.config?.settings?.[key] ??
      node?.config?.[key] ??
      node?.[key];
  }

  /**
   * Builds a generic drillable tree from any object/array.
   * - Skips keys whose value is null, undefined, or ''. Standard execution
   *   envelope fields are restored separately for expression authoring.
   * - path starts with the root key and brackets nested keys, e.g.
   *   output['nested_key']. Array positions use numeric indexes, e.g.
   *   output['items'][0].
   */
  buildOutputTree(value: any, path: string): any[] {
    if (value === null || value === undefined || value === '') return [];

    if (Array.isArray(value)) {
      return value
        .map((item: any, idx: number) => {
          if (item === null || item === undefined || item === '') return null;
          const isNamedParameter = item?.param_name !== undefined && item?.param_name !== null;
          const key = isNamedParameter ? item.param_name : String(idx);
          const childPath = isNamedParameter
            ? (path ? `${path}['${key}']` : key)
            : `${path}[${idx}]`;
          const children = (item && typeof item === 'object')
            ? this.buildOutputTree(item.children ?? item, childPath)
            : [];
          return {
            param_name: key, path: childPath, param_type: item?.param_type,
            default_value: item?.default_value, children
          };
        })
        .filter((n: any) => n !== null);
    }

    if (typeof value === 'object') {
      return Object.entries(value)
        .filter(([, val]) => val !== null && val !== undefined && val !== '')
        .map(([key, val]) => {
          const childPath = path ? `${path}['${key}']` : key;
          const children = (val && typeof val === 'object')
            ? this.buildOutputTree(val, childPath)
            : [];
          return { param_name: key, path: childPath, children };
        });
    }

    return [];
  }

  getNestedKeys(obj: Record<string, any>): string[] {
    return Object.keys(obj).flatMap(key => {
      const value = obj[key];
      return value && typeof value === 'object' && !Array.isArray(value)
        ? [key, ...this.getNestedKeys(value)]
        : [key];
    });
  }

  private getWebhookPayload(node: any): any {
    const rawPayload =
      node?.formData?.properties?.payload ??
      node?.formData?.payload ??
      node?.properties?.payload ??
      node?.config?.properties?.payload ??
      node?.config?.config?.properties?.payload ??
      node?.config?.config?.payload ??
      node?.config?.payload ??
      node?.payload ??
      node?.output_data?.payload ??
      node?.output_data?.output?.payload;

    if (typeof rawPayload === 'string') {
      try {
        return JSON.parse(rawPayload);
      } catch {
        return {};
      }
    }

    return rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
  }

  getEventContext() {
    return [
      "id", "uuid", "device_name", "device_type",
      "ip_address", "affected_component", "affected_component_type",
      "affected_component_name", "environment", "application_name",
      "event_metric", "severity", "operational_data", "description",
      "event_datetime", "recovered_datetime", "category", "event_type",
      "status", "source_account_name", "received_datetime",
    ]
  }

  getAlertContext() {
    return [
      "id", "uuid", "device_name", "device_type",
      "ip_address", "description", "severity", "status",
      "source_account_name", "event_count", "event_metric",
      "created_datetime", "recovered_datetime", "first_event_datetime",
      "last_event_datetime",
    ]
  }

  getConditionContext() {
    return [
      "id", "uuid", "description", "status",
      "severity", "alert_count", "event_count",
      "sources", "source_accounts", "created_datetime",
      "first_alert_datetime", "last_alert_datetime",
      "recovered_datetime", "ticket_id", "ticket_uuid",
    ]

  }

  getStatusFaClass(status?: string): string {
    switch (status) {
      case 'Success': return 'fas fa-check-circle text-success';
      case 'Failed': return 'fas fa-exclamation-circle text-danger';
      case 'Skipped': return 'fas fa-clock text-warning';
      case 'Queued': return 'fas fa-clock text-muted';
      case 'Started': return 'fas fa-check-circle text-success';
      case 'Canceled': return 'fas fa-exclamation-circle text-danger';
      case 'Running': return 'fas fa-spinner text-primary';
      default: return ''; // neutral dot
    }
  }

  getOutputOfNode() {
    console.log(this.realTimeData, "realtime data parentI")
    this.nodeOutput = this.realTimeData ? this.realTimeData?.output_data : '';
    this.buildOutputViews(this.nodeOutput);
  }

  processRealTimeData(form: FormGroup): void {
    if (!form || !this.realTimeData) return;

    const flatRealTimeData = this.flattenObject(this.realTimeData);

    Object.keys(form.controls).forEach(key => {
      const value = flatRealTimeData[key];

      if (value !== undefined && value !== null && !form.contains(key + '_resolved')) {

        if (Array.isArray(value)) {
          // create FormArray of FormGroups
          const formArray = new FormArray(
            value.map(item => new FormGroup(
              Object.keys(item).reduce((acc, k) => {
                acc[k] = new FormControl(item[k]);
                return acc;
              }, {})
            ))
          );

          form.addControl(key + '_resolved', formArray);

        } else {
          // scalar field
          form.addControl(key + '_resolved', new FormControl(value));
        }
      }
    });
  }


  flattenObject(obj: any, result: any = {}): any {
    for (const key in obj) {
      if (!obj.hasOwnProperty(key)) continue;

      const value = obj[key];

      if (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
      ) {
        this.flattenObject(value, result);
      } else {
        result[key] = value;
      }
    }
    return result;
  }

  getResolvedValue(
    form: FormGroup,
    arrayName: string,
    index: number,
    fieldName: string
  ): any | null {
    if (!form || !arrayName || index === null || index === undefined) {
      return null;
    }

    const resolvedArrayControl = form.get(arrayName + '_resolved');



    //Check that it's actually a FormArray
    // if (!(resolvedArrayControl instanceof FormArray)) return null;

    const resolvedArray = resolvedArrayControl as FormArray;

    const control = resolvedArray.at(index)?.get(fieldName);
    return control ? control.value : null;
  }


  getResolvedControlValue(
    form: FormGroup,
    controlName: string
  ): any | null {
    if (!form || !controlName) return null;

    const resolvedControl = form.get(controlName + '_resolved');
    return resolvedControl ? resolvedControl.value : null;
  }

  getTableDetailsCreate(uuid: string, type: string, form: FormGroup) {
    console.log('<><><<', type, form)
    this.svc.getTableDetails(uuid)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        res => {
          this.spinner.stop('main');
          /* ---------- Create Ticket ---------- */
          if (type === nodeTypes.CreateITSMTicket && form) {
            const inputsArray = form.get('inputs') as FormArray;

            // Preserve defaults
            const defaultValueMap = new Map(
              (inputsArray.value ?? []).map(i => [i.param_name, i.default_value])
            );

            inputsArray.clear();

            res.fields.forEach(f => {
              if (f.field_type === 'COMMENTS') return;

              inputsArray.push(
                this.svc.itsmFieldsGroup({
                  ...f,
                  default_value: defaultValueMap.get(f.field_name) ?? ''
                })
              );
            });
            this.getOutputs(res, this.createTicketForm);
          }
        },
        () => this.spinner.stop('main')
      );
  }

  getCacheKey(uuid: string, type: string, nodeId?: number) {
    return `${uuid}_${type}_${nodeId ?? 'default'}`;
  }


  getTableDetails(uuid: string, form?: FormGroup) {

    this.spinner.start('main');

    this.svc.getTableDetails(uuid)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe(
        res => {
          this.processResponse(res, uuid, this.nodeData.node_type, form);
          this.spinner.stop('main');
        },
        () => this.spinner.stop('main')
      );
  }



  processResponse(res: any, uuid: string, type?: string, form?: FormGroup) {
    console.log('<<<<<<<<<<<<<<<<<<<<<', res, uuid, type, form)

    /* ---------- Update Ticket ---------- */
    if (type === nodeTypes.UpdateITSMTicket) {
      this.updateTicketList = res.fields.map(f => f.field_name);
      this.getOutputs(res, this.updateTicketForm);
      return;
    }

    /* ---------- Get Ticket ---------- */
    if (type === nodeTypes.GetITSMTicket && form === this.getTicketForm) {
      this.getTicketKeyList = [
        'uuid',
        'ticket_id',
        ...res.fields.map(f => f.field_name)
      ];

      this.resetOutputsWithBaseFields(this.getTicketForm);

      const outputsArray = this.getTicketForm.get('outputs') as FormArray;

      res.fields.forEach(f => {
        if (f.field_type !== 'COMMENTS' &&
          f.field_name !== 'uuid' &&
          f.field_name !== 'ticket_id') {
          outputsArray.push(
            this.fb.group({
              param_name: f.field_name,
              expression_type: 'jmespath',
              expression: f.field_name
            })
          );
        }
      });
      return;
    }

    /* ---------- Comment ---------- */
    if (form === this.commentInTicketForm) {
      this.commentFieldsList = res.fields
        .filter(f => f.field_type === 'COMMENTS')
        .map(f => f.field_name);
      return;
    }
  }


  getOutputs(res, form) {
    const outputsArray = form.get('outputs') as FormArray;

    outputsArray.clear();

    outputsArray.push(
      this.svc.createOutput('uuid', 'jmespath', 'uuid')
    );

    outputsArray.push(
      this.svc.createOutput('ticket_id', 'jmespath', 'ticket_id')
    );
    // Avoid duplicate outputs
    const existingOutputParams = new Set(
      outputsArray.controls.map(c => c.get('param_name')?.value)
    );
    res.fields.forEach(f => {
      if (f.field_type === 'COMMENTS') return;
      // Outputs (unique)
      const paramName = f.field_name ?? f.param_name;
      if (
        paramName !== 'uuid' &&
        paramName !== 'ticket_id' &&
        !existingOutputParams.has(paramName)
      ) {
        outputsArray.push(
          this.fb.group({
            param_name: paramName,
            expression_type: 'jmespath',
            expression: paramName
          })
        );
        existingOutputParams.add(paramName);
      }
    });
  }


  resetOutputsWithBaseFields(form) {
    const outputsArray = form.get('outputs') as FormArray;

    // Clear all existing controls
    outputsArray.clear();

    // Always-required base outputs
    const baseOutputs = [
      { param_name: 'uuid', expression_type: 'jmespath', expression: 'uuid' },
      { param_name: 'ticket_id', expression_type: 'jmespath', expression: 'ticket_id' }
    ];

    baseOutputs.forEach(o => {
      outputsArray.push(this.fb.group(o));
    });
  }

  // --- Drag & Drop handlers ---
  // 2. Drag start handler
  onDragStart(event: DragEvent, nodeData: any, variable: any, child?: any) {
    event.dataTransfer?.setData(
      'text/plain',
      this.getDragText(nodeData, variable, child)
    );
  }

  getDragText(nodeData: any, variable: any, childData?: any): string {
    // special case for global context -> leave as is
    if (nodeData === 'context') {
      return `${variable.value}`;
    }

    if (nodeData === 'workflow') {
      const varKey = variable?.param_name;
      if (childData) {
        const childKey = typeof childData === 'string' ? childData : childData?.param_name;
        return `{{ vars['${varKey}']['${childKey}'] }}`;
      }
      return `{{ vars['${varKey}'] }}`;
    }

    // Connected node case: variable.path starts with the root key and uses
    // brackets for nested keys, e.g. output['name'] or status.
    let path: string = variable?.path ?? `['${variable?.param_name}']`;
    if (childData) {
      const childKey = typeof childData === 'string' ? childData : childData?.param_name;
      path = `${path}['${childKey}']`;
    }
    const pathAccessor = path.startsWith('[') ? path : `.${path}`;
    return `{{ tasks.node_${nodeData.node_id}${pathAccessor} }}`;
  }

  onDrop(event: DragEvent, control: FormControl, key?: string) {
    if (key === 'name') {
      event.preventDefault();
      return;
    }
    event.preventDefault();

    const input = event.target as HTMLInputElement;
    input.classList.remove('drag-highlight');

    const cursorPos = input.selectionStart || 0;
    const draggedText = event.dataTransfer?.getData('text/plain') || '';

    const before = input.value.slice(0, cursorPos);
    const after = input.value.slice(cursorPos);
    const newValue = before + draggedText + after;

    control.setValue(newValue);

    input.value = newValue;
    input.focus();
    input.setSelectionRange(
      cursorPos + draggedText.length,
      cursorPos + draggedText.length
    );
  }

  onDragEnter(event: DragEvent, key: string) {
    if (key === 'name') return;
    const input = event.target as HTMLInputElement;
    input.focus();
    input.classList.add('drag-highlight');
  }

  onDragOver(event: DragEvent, key?: string) {
    if (key === 'name') {
      event.preventDefault();
      event.dataTransfer!.dropEffect = 'none';
      return;
    }
    event.preventDefault();

    const input = event.target as HTMLInputElement;
    const rect = input.getBoundingClientRect();
    const x = event.clientX - rect.left;

    // Ensure font is monospace? (else approx calc)
    const relativePos = x / rect.width;
    const caretPos = Math.round(relativePos * input.value.length);

    input.setSelectionRange(caretPos, caretPos); // moves caret
  }

  onDragLeave(event: DragEvent, key?: string) {
    if (key === 'name') {
      return;
    }
    const input = event.target as HTMLInputElement;
    input.classList.remove('drag-highlight');
  }

  save(action: 'save' | 'test' = 'save') {
    console.log('final form>>>', this.nodeForm.getRawValue())
    const formDataByTabs = this.getFormDataByTabs();

    /////////////Schedule Unity/////////////////////
    if (this.nodeData?.node_type === 'Schedule Trigger') {
      const rawMeta = this.scheduleSvc?.getFormValue();
      const scheduleMeta = rawMeta?.schedule_meta
        ? { ...rawMeta.schedule_meta, run_now: false }
        : { ...rawMeta, run_now: false };
      if (formDataByTabs.properties) {
        formDataByTabs.properties.unity_schedule = scheduleMeta;
      }
    }
    /////////////Schedule Unity/////////////////////

    /////////////Condition Builder/////////////////////
    this.applyConditionPayloads(formDataByTabs);
    console.log('formDataByTabs with conditions>>>', formDataByTabs);
    /////////////Condition Builder/////////////////////

    this.markAllTouched(this.nodeForm);
    this.validateConditionFields();
    const hasErrors = this.hasAnyErrors(this.formErrors);
    if (action === 'save' || (action === 'test' && !hasErrors)) {
      this.bsModalRef.hide();
    }

    this.onSave(formDataByTabs, {
      success: true,
      updateNodeName: this.nodeData.name,
      errors: this.formErrors,
      validationMessages: this.getAllValidationMessages(),
      action: action,
    });
  }

  private hasAnyErrors(errors: any): boolean {
    if (errors === null || errors === undefined) {
      return false;
    }
    if (typeof errors === 'string') {
      return errors.trim().length > 0;
    }
    if (Array.isArray(errors)) {
      return errors.some(item => this.hasAnyErrors(item));
    }
    if (typeof errors === 'object') {
      return Object.values(errors).some(val => this.hasAnyErrors(val));
    }
    return false;
  }

  private applyConditionPayloads(formDataByTabs: Record<string, any>) {
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      const tabData = formDataByTabs[tab.id];
      if (!tabData) return;
      (tab.fields || []).forEach(field => {
        this.applyConditionPayloadsForField(field, tabData, this.nodeForm);
      });
    });
  }

  private applyConditionPayloadsForField(field: any, containerData: any, form: FormGroup) {
    const fieldKey = field.control_name || field.key;
    if (!fieldKey || !containerData || !Object.prototype.hasOwnProperty.call(containerData, fieldKey)) return;

    if (field.type === 'condition') {
      const tree = field._conditionTree || { type: 'group', condition: 'AND', children: [] };
      containerData[fieldKey] = this.buildConditionPayload(tree);
      return;
    }

    if (field.type === 'array') {
      const rows: any[] = containerData[fieldKey];
      if (!Array.isArray(rows)) return;

      const array = this.getDynamicFormArray(form, fieldKey);

      rows.forEach((rowData: any, i: number) => {
        const rowGroup = (array?.at ? array.at(i) : array?.controls?.[i]) as FormGroup;
        const rowFields: any[] = (rowGroup as any)?._rowFields || field.fields || [];

        rowFields.forEach((childField: any) => {
          this.applyConditionPayloadsForField(childField, rowData, rowGroup);
        });
      });
      return;
    }

    // nested plain field group (non-array), if your schema supports it
    if (field.fields?.length && containerData[fieldKey]) {
      const nestedForm = form.get(fieldKey) as FormGroup;
      field.fields.forEach((childField: any) => {
        this.applyConditionPayloadsForField(childField, containerData[fieldKey], nestedForm || form);
      });
    }
  }

  private getFormDataByTabs(): Record<string, any> {
    const result: Record<string, any> = {};
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      result[tab.id] = this.getVisibleFieldValues(this.nodeForm, tab.fields || []);
    });
    return result;
  }

  private getVisibleFieldValues(form: FormGroup, fields: DynamicField[]): Record<string, any> {
    const values: Record<string, any> = {};

    (fields || []).forEach(field => {
      const controlName = field.control_name;
      if (!controlName || !form.get(controlName) || !this.evaluateVisibleWhen(field.visible_when, form)) {
        return;
      }

      const control = form.get(controlName);
      if (this.getDynamicFieldType(field) === 'array') {
        const formArray = control as FormArray;
        values[controlName] = (formArray?.controls || []).map(row => {
          const rowFields = (row as any)?._rowFields || field.fields || [];
          return this.getVisibleFieldValues(row as FormGroup, rowFields);
        });
        return;
      }

      if (this.getDynamicFieldType(field) === 'group') {
        values[controlName] = this.getVisibleFieldValues(
          control as FormGroup,
          field.fields || []
        );
        return;
      }

      values[controlName] = this.normalizeDynamicFieldStoredValue(field, control?.value);
    });

    return values;
  }

  toggleContextVariables() {
    this.contextVarHeader = !this.contextVarHeader;
  }
  toggleWorkflowVariables() {
    this.workflowVarHeader = !this.workflowVarHeader;
  }
  toggleAccordion(nodeId: number) {
    this.accordionState[nodeId] = !this.accordionState[nodeId];
  }

  isAccordionOpen(nodeId: number): boolean {
    return !!this.accordionState[nodeId];
  }

  closeModal(action?: 'save' | 'test') {
    //need to add saveformData to this.updatedFormDatas
    if (action === 'save' || action === 'test') {
      if (this.onClose) {
        this.onClose(this.updatedFormDatas, { action }); // send back to parent
        this.bsModalRef.hide();
      }
      console.log(this.updatedFormDatas, "updated form data")
    } else {
      this.bsModalRef.hide();
    }
  }

  getAttributesForInput(input: any): string[] {
    const paramType = this.normalizeContextParamType(input?.param_type);

    if (paramType === 'CLOUD_ACCOUNT') {
      return ['uuid', 'name', 'cloud_type'];
    }

    if (paramType === 'CREDENTIAL') {
      return [];
    }

    if (paramType === 'TARGET') {
      return ['uuid', 'name', 'ip_address', 'os', 'device_type'];
    }

    return [];
  }

  private normalizeContextParamType(paramType: any): string {
    return String(paramType ?? '')
      .trim()
      .replace(/[\s-]+/g, '_')
      .toUpperCase();
  }

  toggleExpand(node: any): void {
    if (this.expandedNodes.has(node)) {
      this.expandedNodes.delete(node);
    } else {
      this.expandedNodes.add(node);
    }
  }

  isExpanded(node: any): boolean {
    return this.expandedNodes.has(node);
  }

  hasExpandable(node: any): boolean {
    return !!(node.children?.length || this.getAttributesForInput(node).length);
  }

  getTypeLabel(node: any): string {
    const paramType = this.normalizeContextParamType(node?.param_type);
    if (paramType === 'CLOUD_ACCOUNT') {
      return 'Cloud Account';
    }
    if (paramType === 'CREDENTIAL') {
      return 'Credential';
    }
    if (paramType === 'TARGET') {
      return 'Target';
    }
    return '';
  }

  private extractAndMapOptions(response: any, field: DynamicField): any[] {
    const items = this.extractOptionItems(response, field.options_api?.data_path);
    // If no label_key/value_key defined, return raw items
    if (!field.options_api?.label_key && !field.options_api?.value_key) {
      return items;
    }
    return this.mapDynamicOptions(items, field);
  }

  getDropdownData() {
    this.spinner.start('main');
    this.userGroups = [];
    this.userList = [];
    this.svc.getDropdownData().pipe(takeUntil(this.ngUnsubscribe)).subscribe(({ userGroups, userList }) => {
      if (userGroups) {
        this.userGroups = _clone(userGroups);
      } else {
        this.userGroups = [];
        this.notification.error(new Notification("Error while fetching User Groups"));
      }

      if (userList) {
        this.userList = _clone(userList);
      } else {
        this.userList = [];
        this.notification.error(new Notification("Error while fetching User List"));
      }
      this.spinner.stop('main');
    });
  }

  compareAccounts(a: any, b: any): boolean {
    return a && b ? a.uuid === b.uuid : a === b;
  }

  isInputParamField(field: DynamicField): boolean {
    return !!this.nodeData?.inputs?.some((i: any) => i.param_name === field.control_name);
  }

  isFieldControlDisabled(field: DynamicField, form: FormGroup): boolean {
    return !!form.get(field.control_name)?.disabled;
  }

  onAIiconClick(field: DynamicField, form: FormGroup): void {
    const control = form.get(field.control_name);
    if (!control) return;

    if (control.disabled) {
      control.enable();
      control.setValue('');
    } else {
      control.setValue('AI INPUT');
      control.disable();
    }
    this.refreshFormErrors();
  }

  expandPrompt(field: DynamicField, form: FormGroup): void {
    this.expandedField = field;
    this.expandedForm = form;
    this.expandedLabel =
      field.label ||
      this.titleCasePipe.transform(
        field.control_name?.includes('_') ? field.control_name.split('_').join(' ') : field.control_name
      ) || '';
    this.isPromptExpanded = true;
  }

  collapsePrompt(): void {
    this.isPromptExpanded = false;
    this.expandedField = null;
    this.expandedForm = null;
  }

  onExpandedInput(event: Event): void {
    if (!this.expandedField || !this.expandedForm) return;
    const value = (event.target as HTMLTextAreaElement).value;
    this.expandedForm.get(this.expandedField.control_name)?.setValue(value, { emitEvent: true });
    this.refreshFormErrors();
  }

  getExpandedPreviewMarkdown(): string {
    const value = String(this.getDisplayValue(this.expandedField, this.expandedForm) ?? '');
    if (value === this.expandedHighlightSource) return this.expandedPreviewMarkdown;
    this.expandedHighlightSource = value;
    this.expandedPreviewTokens = [];
    const isHtmlDocument = /<!doctype\s+html\b|<html\b/i.test(value);
    const isHtml = /<!doctype\s+html\b|<!--|<[a-z][\w:-]*(?:\s|\/?>)/i.test(value);
    // A title belongs to the browser document head. Angular strips that wrapper
    // in an inline preview but retains its text, duplicating the visible heading.
    // Marked also treats lines indented by four or more spaces as code after an
    // HTML block boundary, so remove presentation-only indentation.
    const previewSource = isHtmlDocument
      ? value.replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/gi, '')
      : value;
    const previewValue = isHtml
      ? previewSource.replace(/^[ \t]+/gm, '')
      : previewSource;
    // Protect Jinja from Markdown interpreting underscores, asterisks or HTML.
    let prefix = 'WFJINJATOKEN';
    while (previewValue.includes(prefix)) prefix += 'X';
    const jinja = /\{\{[\s\S]*?\}\}|\{%[\s\S]*?%\}|\{#[\s\S]*?#\}/g;
    this.expandedPreviewMarkdown = previewValue.replace(jinja, (text: string) => {
      const className = text.startsWith('{%') ? 'ph-s' : text.startsWith('{#') ? 'ph-c' : 'ph-x';
      const marker = `${prefix}${this.expandedPreviewTokens.length}END`;
      this.expandedPreviewTokens.push({ marker, text, className });
      return marker;
    });
    return this.expandedPreviewMarkdown;
  }

  highlightExpandedPreview(root: HTMLElement): void {
    const doc = root.ownerDocument;
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const node of nodes) {
      let remaining = node.data;
      const fragment = doc.createDocumentFragment();
      let matched = false;
      while (remaining) {
        const token = this.expandedPreviewTokens
          .filter(item => remaining.includes(item.marker))
          .sort((a, b) => remaining.indexOf(a.marker) - remaining.indexOf(b.marker))[0];
        if (!token) break;
        matched = true;
        const index = remaining.indexOf(token.marker);
        fragment.appendChild(doc.createTextNode(remaining.slice(0, index)));
        const chip = doc.createElement('span');
        chip.className = token.className;
        chip.textContent = token.text;
        fragment.appendChild(chip);
        remaining = remaining.slice(index + token.marker.length);
      }
      if (matched) {
        fragment.appendChild(doc.createTextNode(remaining));
        node.parentNode?.replaceChild(fragment, node);
      }
    }
  }

  loadDynamicSchema(apiSchema: ApiSchema, values: Record<string, any> = {}): void {
    this.clearRemoteOptionSearches();
    this.targetSelectionRequests.forEach(subscription => subscription.unsubscribe());
    this.targetSelectionRequests.clear();
    this.dynamicOptionStore = {};
    this.dynamicOptionLoading = {};
    this.dynamicOptionErrors = {};
    this.targetSelectionOptions = new WeakMap<DynamicField, Record<string, any[]>>();
    this.targetSelectionLoading = new WeakMap<DynamicField, Record<string, boolean>>();
    this.targetSelectionErrors = new WeakMap<DynamicField, Record<string, string>>();
    this.targetSelectionFetched = new WeakMap<DynamicField, Record<string, boolean>>();
    this.initialValues = values || {};
    this.dynamicSchema = this.normalizeSchema(apiSchema);

    this.nodeForm = this.fb.group({});
    this.formErrors = {};
    this.validationMessages = {};
    this.fieldModes = {};
    this.fieldValues = {};
    this.fieldFormIds = new WeakMap<FormGroup, string>();
    this.nextFieldFormId = 0;

    this.ensureControlsForSchema(this.nodeForm, this.dynamicSchema);
    this.initializeDynamicOptions();
    this.initializeTargetSelectionOptions();
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.walkFieldContexts(this.nodeForm, tab.fields || [], (field, form) => {
        if (field.form_api && (
          this.getDynamicFieldType(field) === 'group' ||
          (field.type === 'filter' && !field.form_api.depends_on?.trim())
        )) {
          this.loadFormApiForField(field, form);
        }
      });
    });
    this.ensureActiveTab();
    this.bindFormErrorRefresh();
    const allFields = (this.dynamicSchema?.tabs || []).flatMap(tab => tab.fields || []);
    this.restoreFieldModes(this.nodeForm, allFields);
    if (this.isViewMode) this.nodeForm.disable({ emitEvent: false });
    this.markAllTouched(this.nodeForm);
    this.refreshFormErrors();
  }

  private bindFormErrorRefresh(): void {
    this.subscriptions.forEach(s => s.unsubscribe());
    this.subscriptions = [];

    this.subscriptions.push(
      this.nodeForm.valueChanges.subscribe(() => this.refreshFormErrors()),
      this.nodeForm.statusChanges.subscribe(() => this.refreshFormErrors())
    );
  }

  private normalizeSchema(schema: ApiSchema): DynamicSchema {
    return {
      tabs: (schema?.tabs || []).map((tab: ApiTab) => ({
        id: tab.id || 'properties',
        label: tab.label || 'Properties',
        fields: this.normalizeFields(tab.fields || [])
      }))
    };
  }

  private normalizeFields(fields: ApiField[]): DynamicField[] {
    const flatFields = ((fields || []) as any[]).flat(Infinity) as ApiField[];
    return flatFields.map((field: ApiField) => {
      const searchable = this.getSearchableSetting(field);
      const normalized: DynamicField = {
        control_name: field.key || '',
        supports_expression: field.supports_expression,
        type: this.normalizeFieldType(field.ui?.widget || field.type || field.data_type, field.fields),
        label: field.ui?.label || field.label,
        placeholder: field.placeholder || (field.type === 'target_search' ? 'Search target type' : undefined),
        helpText: field.help_text,
        maxlength: field.max_length,
        rows: field.rows,
        default: field.default,
        disabled: field.disabled === true || field.read_only === true,
        add_button_label: field.add_label,
        min_items: field.min_items,
        options: field.options || [],
        multiselect_properties: searchable === undefined
          ? field.multiselect_properties
          : { ...this.multiselectProperties, ...field.multiselect_properties, enableSearch: searchable },
        remoteSearch: field.type === 'target_search',
        options_api: field.type === 'target_search' && field.options_api ? {
          ...field.options_api,
          label_key: field.options_api.label_key || 'name',
          search_key: field.options_api.search_key || 'ip_address'
        } : field.options_api || null,
        form_api: field.form_api || null,
        show_add_remove: field.show_add_remove ?? true,
        validators: this.normalizeValidators(field.validators),
        required: field.required === true,
        visible_when: this.normalizeVisibleWhen(field.visible_when),
        clear_on_hide: field.clear_on_hide ?? false,
        width: field.width ?? 'full',
        fields: field.fields?.length ? this.normalizeFields(field.fields) : undefined,
        condition_type: field.condition_type,   // <-- add
        min_conditions: field.min_conditions,
        searchable,
        clearable: field.clearable ?? true,
        close_on_select: field.close_on_select ?? field.multiselect_properties?.closeOnSelect,
        optionTemplate: field.option_template,
        noOptionsText: field.no_options_text || `No ${field.label || this.prettify(field.key || 'options')} found`,
        loadingText: field.loading_text || `Loading ${field.label || this.prettify(field.key || 'options')}...`,
        allow_custom_values: field.allow_custom_values === true,
        read_only: field.read_only,
        allow_expression: field.allow_expression,
        target_selection_ui: field.ui?.widget?.toUpperCase() === 'TARGET_SELECTION' ? field.ui : undefined
      };
      return normalized;
    });
  }

  private normalizeFieldType(type?: string, childFields?: ApiField[]): string {
    const normalizedType = (type || '').toLowerCase().replace(/-/g, '_');

    if (normalizedType === 'target_selection') {
      return 'target_selection';
    }

    if (['single_select', 'searchable_select', 'dynamic_select', 'dynamic_searchable_select'].includes(normalizedType)) {
      return 'select';
    }

    if (['target_search', 'multi_select', 'searchable_multi_select', 'searchable_multiselect', 'dynamic_multi_select', 'dynamic_multiselect', 'dynamic_searchable_multi_select', 'dynamic_searchable_multiselect'].includes(normalizedType)) {
      return 'multiselect';
    }

    if (type === 'textarea') {
      return 'text_area';
    }

    if (type === 'form_array' || type === 'form-array') {
      return 'array';
    }

    if (type === 'form_group' || type === 'form-group') {
      return 'group';
    }

    if (type) {
      return type;
    }

    return childFields?.length ? 'array' : 'text';
  }

  private getSearchableSetting(field: ApiField): boolean | undefined {
    if (field.allow_custom_values === true) return true;
    if (field.searchable !== undefined) return field.searchable;
    const type = (field.type || '').toLowerCase().replace(/-/g, '_');
    if (type === 'target_search' || type.includes('searchable')) return true;
    if (['single_select', 'dynamic_select', 'multi_select', 'dynamic_multi_select', 'dynamic_multiselect'].includes(type)) {
      return false;
    }

    // Legacy multiselect schemas expressed this through the old dropdown
    // settings object rather than the top-level searchable flag.
    if (type === 'multiselect') {
      return field.multiselect_properties?.enableSearch ?? true;
    }

    return type === 'select' ? false : undefined;
  }

  readonly addDynamicOptionTag = (term: string): { label: string; value: string } => ({
    label: term.trim(),
    value: term.trim()
  });

  private normalizeValidators(validators: any): any {
    if (!Array.isArray(validators)) {
      return validators;
    }

    return validators.map((validator: ApiValidator) => ({
      ...validator,
      type: this.normalizeValidatorType(validator.type)
    }));
  }

  private normalizeValidatorType(type: string): string {
    switch (type) {
      case 'min_length':
        return 'minlength';
      case 'max_length':
        return 'maxlength';
      case 'minLength':
        return 'minlength';
      case 'maxLength':
        return 'maxlength';
      default:
        return type;
    }
  }

  private normalizeVisibleWhen(visibleWhen: any): any {
    if (!visibleWhen) {
      return null;
    }

    const normalizeOne = (condition: ApiVisibleWhen): DynamicVisibleWhen => {
      const controlName = condition.control_name || condition.field || '';
      const operator = condition.operator as string;

      if (operator === 'neq') {
        return {
          control_name: controlName,
          not_value: condition.value
        };
      }

      if (operator === 'nin') {
        return {
          control_name: controlName,
          not_value: condition.value // array → "not in this list"
        };
      }

      if (operator === 'in') {
        return {
          control_name: controlName,
          value: condition.value,
          is_in: true // array → "in this list" (distinguishes from plain eq)
        };
      }

      return {
        control_name: controlName,
        value: condition.value
      };
    };

    return Array.isArray(visibleWhen)
      ? visibleWhen.map(normalizeOne)
      : normalizeOne(visibleWhen);
  }

  get visibleTabs(): DynamicTab[] {
    return (this.dynamicSchema?.tabs || []).filter(tab => !!tab.fields?.length);
  }

  get activeFields(): DynamicField[] {
    const active = this.visibleTabs.find(tab => tab.id === this.activeTab) || this.visibleTabs[0];
    return active?.fields || [];
  }

  get hasNoConfigurableFields(): boolean {
    return this.activeFields.every(field => this.getDynamicFieldType(field) === 'hidden');
  }

  private ensureActiveTab(): void {
    const tabs = this.visibleTabs;
    if (!tabs.length) {
      this.activeTab = 'properties';
      return;
    }

    if (!tabs.some(tab => tab.id === this.activeTab)) {
      this.activeTab = tabs[0].id;
    }
  }

  private ensureControlsForSchema(form: FormGroup, schema: DynamicSchema): void {
    (schema?.tabs || []).forEach(tab => {
      (tab.fields || []).forEach(field => {
        this.ensureFieldControl(form, field);
        this.ensureFieldValidationState(field);
      });
    });
    this.reconcileVisibleControlTypes(
      form,
      (schema?.tabs || []).reduce(
        (fields, tab) => fields.concat(tab.fields || []),
        [] as DynamicField[]
      )
    );
  }

  private ensureFieldControl(form: FormGroup, field: DynamicField): void {
    if (!field?.control_name) {
      return;
    }

    const type = this.getDynamicFieldType(field);

    if (type === 'target_selection') {
      if (!form.get(field.control_name)) {
        const initialValue = this.getInitialSchemaFieldValue(field.control_name) ?? field.default;
        const group = this.createTargetSelectionGroup(field, initialValue);
        if (field.disabled === true) {
          group.disable({ emitEvent: false });
        }
        form.addControl(field.control_name, group);
      }
      return;
    }

    if (type === 'array') {
      if (!form.get(field.control_name)) {
        const formArray = this.createInitialArray(field);
        form.addControl(field.control_name, formArray);
      }
      return;
    }

    if (type === 'group') {
      if (!form.get(field.control_name)) {
        const groupValue = this.getInitialSchemaFieldValue(field.control_name);
        const group = this.createFieldGroup(field.fields || [], groupValue);
        if (field.disabled === true) {
          group.disable({ emitEvent: false });
        }
        form.addControl(field.control_name, group);
      }
      return;
    }

    if (!form.get(field.control_name)) {
      const initialValue = this.getInitialFieldValue(
        field,
        this.getInitialSchemaFieldValue(field.control_name)
      );
      const disabled = field.disabled === true || initialValue === 'AI INPUT';

      form.addControl(
        field.control_name,
        this.fb.control(
          { value: initialValue, disabled },
          this.getValidatorsFromField(field)
        )
      );
    }
  }

  // private createInitialArray(field: DynamicField): FormArray {
  //   const existingItems = Array.isArray(this.initialValues?.[field.control_name]) ? this.initialValues[field.control_name] : Array.isArray(this.initialValues?.properties?.[field.control_name]) ? this.initialValues.properties[field.control_name] : [];

  //   const groups = existingItems.map((item: any) =>
  //     this.createArrayItemGroup(field.fields || [], item)
  //   );

  //   const minItems = field.min_items || 0;
  //   while (groups.length < minItems) {
  //     groups.push(this.createArrayItemGroup(field.fields || []));
  //   }


  //   return this.fb.array(groups, this.getArrayValidatorsFromField(field));
  // }

  private createInitialArray(field: DynamicField): FormArray {
    const existingItems = Array.isArray(this.initialValues?.[field.control_name]) ? this.initialValues[field.control_name] : Array.isArray(this.initialValues?.properties?.[field.control_name]) ? this.initialValues.properties[field.control_name] : [];
    return this.createArrayForField(field, existingItems);
  }

  private createNestedArray(field: DynamicField, existingValue: any): FormArray {
    return this.createArrayForField(field, existingValue);
  }

  private createArrayForField(field: DynamicField, existingValue: any): FormArray {
    const items = Array.isArray(existingValue) ? existingValue : [];
    const groups = items.map((item: any) => this.createArrayRow(field, item));

    const minItems = field.min_items || 0;
    while (groups.length < minItems) {
      groups.push(this.createArrayRow(field));
    }

    return this.fb.array(groups, this.getArrayValidatorsFromField(field));
  }

  private createArrayRow(field: DynamicField, itemValue: any = {}): FormGroup {
    const clonedFields = this.getFreshRowFields(field.fields || []);
    this.restoreConditionTrees(clonedFields, itemValue);

    const group = this.createArrayItemGroup(clonedFields, itemValue);
    (group as any)._rowFields = clonedFields;
    return group;
  }

  private restoreConditionTrees(fields: DynamicField[], itemValue: any): void {
    const values = itemValue && typeof itemValue === 'object' && !Array.isArray(itemValue)
      ? itemValue
      : {};

    (fields || []).forEach((childField: any) => {
      if (childField.type !== 'condition') return;

      const key = childField.control_name || childField.key;
      const savedCondition = values[key];
      if (savedCondition) {
        const parsed = this.parseConditionPayload(savedCondition);
        const tree: ConditionGroup = parsed.type === 'group'
          ? parsed as ConditionGroup
          : { type: 'group', condition: 'AND', children: [parsed] };

        const minConditions = this.getMinConditions(childField);
        while (this.countRules(tree) < minConditions) {
          tree.children.push(this.createRule());
        }
        childField._conditionTree = tree;
      }
    });
  }

  // addDynamicArrayItem(field: DynamicField, form: FormGroup): void {
  //   const array = this.getDynamicFormArray(form, field.control_name);
  //   if (!array) {
  //     return;
  //   }

  //   array.push(this.createArrayItemGroup(field.fields || []));
  //   this.refreshFormErrors();
  // }

  addDynamicArrayItem(field: DynamicField, form: FormGroup): void {
    const array = this.getDynamicFormArray(form, field.control_name);
    if (!array) {
      return;
    }
    array.push(this.createArrayRow(field));
    this.refreshFormErrors();
  }

  private getFreshRowFields(fields: DynamicField[]): DynamicField[] {
    const cloned = JSON.parse(JSON.stringify(fields || []));
    this.stripRuntimeState(cloned);
    return cloned;
  }

  private stripRuntimeState(fields: any[]): void {
    fields.forEach(f => {
      delete f._conditionTree;
      delete f._dynamicOptions;
      delete f._dynamicOptionsLoading;
      delete f._dynamicOptionsLoadedFor;
      if (f.fields?.length) {
        this.stripRuntimeState(f.fields); // in case of further nesting
      }
    });
  }

  private createArrayItemGroup(fields: DynamicField[], itemValue: any = {}): FormGroup {
    return this.createFieldGroup(fields, itemValue);
  }

  private createFieldGroup(fields: DynamicField[], groupValue: any = {}): FormGroup {
    const group = this.fb.group({});
    const values = groupValue && typeof groupValue === 'object' && !Array.isArray(groupValue)
      ? groupValue
      : {};

    (fields || []).forEach(field => {
      if (!field.control_name) {
        return;
      }

      if (this.getDynamicFieldType(field) === 'target_selection') {
        const targetSelection = this.createTargetSelectionGroup(field, values[field.control_name] ?? field.default);
        if (field.disabled === true) {
          targetSelection.disable({ emitEvent: false });
        }
        group.addControl(field.control_name, targetSelection);
        return;
      }

      if (this.getDynamicFieldType(field) === 'array') {
        const nestedArray = this.createNestedArray(field, values[field.control_name]);
        group.addControl(field.control_name, nestedArray);
        return;
      }

      if (this.getDynamicFieldType(field) === 'group') {
        const nestedGroup = this.createFieldGroup(field.fields || [], values[field.control_name]);
        if (field.disabled === true) {
          nestedGroup.disable({ emitEvent: false });
        }
        group.addControl(field.control_name, nestedGroup);
        return;
      }

      if (!group.get(field.control_name)) {
        const initialValue = this.getInitialFieldValue(field, values[field.control_name]);
        group.addControl(
          field.control_name,
          this.fb.control(
            {
              value: initialValue,
              disabled: field.disabled === true || initialValue === 'AI INPUT'
            },
            this.getValidatorsFromField(field)
          )
        );
      }
    });

    this.reconcileVisibleControlTypes(group, fields || []);
    return group;
  }

  private reconcileVisibleControlTypes(form: FormGroup, fields: DynamicField[]): void {
    const fieldsByControlName = (fields || []).reduce((groups, field) => {
      if (!field?.control_name) return groups;
      const siblings = groups.get(field.control_name) || [];
      siblings.push(field);
      groups.set(field.control_name, siblings);
      return groups;
    }, new Map<string, DynamicField[]>());

    fieldsByControlName.forEach(siblings => {
      if (!siblings.some(field => this.getDynamicFieldType(field) === 'target_selection')) {
        return;
      }

      const visibleField = siblings.find(field =>
        this.evaluateVisibleWhen(field.visible_when, form)
      );
      if (!visibleField) return;

      const currentControl = form.get(visibleField.control_name);
      const visibleType = this.getDynamicFieldType(visibleField);
      const isTargetSelectionGroup = currentControl instanceof FormGroup &&
        !!currentControl.get('target_source');

      if (visibleType === 'target_selection') {
        if (isTargetSelectionGroup) return;

        const currentValue = currentControl?.value;
        const initialValue = currentValue && typeof currentValue === 'object' && !Array.isArray(currentValue)
          ? currentValue
          : visibleField.default;
        const replacement = this.createTargetSelectionGroup(visibleField, initialValue);
        if (visibleField.disabled === true || this.isViewMode) {
          replacement.disable({ emitEvent: false });
        }
        form.setControl(visibleField.control_name, replacement, { emitEvent: false });
        return;
      }

      if (!isTargetSelectionGroup) return;

      const initialValue = this.getInitialFieldValue(visibleField, undefined);
      const replacement = this.fb.control(
        {
          value: initialValue,
          disabled: visibleField.disabled === true || initialValue === 'AI INPUT'
        },
        this.getValidatorsFromField(visibleField)
      );
      form.setControl(visibleField.control_name, replacement, { emitEvent: false });
    });
  }

  private createTargetSelectionGroup(field: DynamicField, value: any): FormGroup {
    const defaults = field.default && typeof field.default === 'object' ? field.default : {};
    const saved = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    const selection = { ...defaults, ...saved };
    const validators = this.isDynamicFieldRequired(field)
      ? [this.targetSelectionValidator()]
      : [];
    const normalizedTarget = this.normalizeTargetSelectionValue(
      selection.target,
      field.target_selection_ui?.target_options_api
    );
    const targetSource = selection.target_source === 'DIRECT'
      ? 'DIRECT'
      : selection.target_source === 'INVENTORY_GROUP' || selection.target_source === 'GROUP'
        ? 'INVENTORY_GROUP'
        : 'INVENTORY';
    const credentialSource = targetSource === 'DIRECT'
      ? 'SELECT'
      : selection.credential_source === 'CREDENTIAL'
        ? 'SELECT'
        : selection.credential_source ?? 'AUTO';
    const savedTarget = selection.target;
    const targetValue = targetSource === 'DIRECT'
      ? Array.isArray(savedTarget) ? savedTarget.join(',') : savedTarget ?? ''
      : targetSource === 'INVENTORY_GROUP'
        ? this.getTargetSelectionIdentifier(
          savedTarget,
          field.target_selection_ui?.group_options_api
        )
      : normalizedTarget === null || normalizedTarget === ''
        ? []
        : Array.isArray(normalizedTarget) ? normalizedTarget : [normalizedTarget];

    const targetSelectionGroup = this.fb.group({
      target_source: [targetSource],
      target: [targetValue],
      collector: [this.normalizeTargetSelectionValue(selection.collector, field.target_selection_ui?.collector_options_api)],
      connection_type: [selection.connection_type ?? 'SSH'],
      port: [selection.port ?? 22],
      credential_source: [credentialSource],
      credential: [this.normalizeTargetSelectionValue(selection.credential, field.target_selection_ui?.credential_options_api)]
    }, { validators });
    this.targetSelectionModeValues.set(targetSelectionGroup, {
      _active_source: targetSource
    });
    return targetSelectionGroup;
  }

  private normalizeTargetSelectionValue(value: any, config?: TargetSelectionOptionsApi): any {
    if (value === undefined || value === null) return null;
    if (Array.isArray(value)) {
      return value.map(item => this.normalizeTargetSelectionValue(item, config));
    }
    if (!value || typeof value !== 'object') return value;

    const valueKeys = Array.isArray(config?.value_key)
      ? this.normalizeDynamicValueKeys(config.value_key)
      : [];
    if (valueKeys.length) return this.projectDynamicOptionValue(value, valueKeys);

    const valueKey = typeof config?.value_key === 'string' ? config.value_key.trim() : '';
    return valueKey ? (this.readPath(value, valueKey) ?? value) : value;
  }

  private getTargetSelectionIdentifier(value: any, config?: TargetSelectionOptionsApi): any {
    const optionValue = value && typeof value === 'object' &&
      value.uuid === undefined && value.id === undefined &&
      Object.prototype.hasOwnProperty.call(value, 'value')
      ? value.value
      : value;
    const normalized = this.normalizeTargetSelectionValue(optionValue, config);
    return normalized && typeof normalized === 'object'
      ? normalized.uuid ?? normalized.id ?? normalized
      : normalized;
  }

  private targetSelectionValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const targetSource = control.get('target_source')?.value;
      const target = control.get('target')?.value;
      const collector = control.get('collector')?.value;
      const connectionType = control.get('connection_type')?.value;
      const port = Number(control.get('port')?.value);
      const credentialSource = control.get('credential_source')?.value;
      const credential = control.get('credential')?.value;

      if (!targetSource ||
        target === null || target === undefined || target === '' ||
        (Array.isArray(target) && target.length === 0)) {
        return { targetSelectionRequired: true };
      }
      if (targetSource === 'DIRECT' && !collector) {
        return { targetSelectionCollectorRequired: true };
      }
      if (!connectionType) {
        return { targetSelectionConnectionRequired: true };
      }
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        return { targetSelectionPort: true };
      }
      if ((targetSource === 'DIRECT' || credentialSource === 'SELECT') && !credential) {
        return { targetSelectionCredentialRequired: true };
      }
      return null;
    };
  }

  private ensureFieldValidationState(field: DynamicField): void {
    if (!field?.control_name) {
      return;
    }

    const type = this.getDynamicFieldType(field);

    if (this.formErrors[field.control_name] === undefined) {
      this.formErrors[field.control_name] = type === 'array' ? [] : type === 'group' ? {} : '';
    }

    if (this.validationMessages[field.control_name] === undefined) {
      this.validationMessages[field.control_name] = this.getFieldValidationMessages(field);
    }

    if ((type === 'array' || type === 'group') && field.fields?.length) {
      this.validationMessages[field.control_name] = field.fields.reduce((acc: any, child) => {
        acc[child.control_name] = this.getFieldValidationMessages(child);
        return acc;
      }, {});

      field.fields.forEach(child => this.ensureFieldValidationState(child));
    }
  }

  private getInitialFieldValue(field: DynamicField, explicitValue: any): any {
    if (explicitValue !== undefined) {
      return this.normalizeDynamicFieldStoredValue(field, explicitValue);
    }

    if (field.default !== undefined) {
      return this.normalizeDynamicFieldStoredValue(field, field.default);
    }

    switch (field.type) {
      case 'checkbox':
        return false;
      case 'multiselect':
        return [];
      default:
        return '';
    }
  }

  private normalizeDynamicFieldStoredValue(field: DynamicField, value: any): any {
    const fieldType = this.getDynamicFieldType(field);
    if (fieldType === 'target_selection') {
      const selection = value && typeof value === 'object' ? value : {};
      const source = selection.target_source === 'DIRECT'
        ? 'DIRECT'
        : selection.target_source === 'INVENTORY_GROUP' || selection.target_source === 'GROUP'
          ? 'INVENTORY_GROUP'
          : 'INVENTORY';
      const targetSource = source;
      const credentialSource = selection.credential_source === 'SELECT' ? 'SELECT' : 'AUTO';
      const normalized: any = {
        target_source: targetSource,
        target: source === 'INVENTORY_GROUP'
          ? this.getTargetSelectionIdentifier(
            selection.target,
            field.target_selection_ui?.group_options_api
          )
          : source !== 'DIRECT'
          ? this.normalizeTargetSelectionValue(selection.target, field.target_selection_ui?.target_options_api) || []
          : Array.isArray(selection.target)
            ? selection.target.join(',')
            : String(selection.target || ''),
        connection_type: selection.connection_type || 'SSH',
        port: Number(selection.port)
      };
      if (targetSource === 'DIRECT') {
        normalized.credential_source = credentialSource;
        normalized.collector = this.getTargetSelectionIdentifier(
          selection.collector,
          field.target_selection_ui?.collector_options_api
        );
        normalized.credential = this.getTargetSelectionIdentifier(
          selection.credential,
          field.target_selection_ui?.credential_options_api
        );
      } else {
        normalized.credential_source = credentialSource;
        if (credentialSource === 'SELECT') {
          normalized.credential = this.getTargetSelectionIdentifier(
            selection.credential,
            field.target_selection_ui?.credential_options_api
          );
        }
      }
      return normalized;
    }
    if (fieldType === 'select') {
      const selectedValue = Array.isArray(value) ? value[0] : value;
      return this.getDynamicOptionValue(selectedValue, field);
    }

    if (fieldType === 'multiselect') {
      // Expression mode intentionally stores its template as a scalar string.
      if (!Array.isArray(value) && this.isExpressionValue(value)) {
        return value;
      }
      if (value === undefined || value === null || value === '') {
        return [];
      }
      const selectedValues = Array.isArray(value) ? value : [value];
      return selectedValues.map(item => this.getDynamicOptionValue(item, field));
    }

    const configuredValueKey = field.options_api?.value_key;
    if (!Array.isArray(configuredValueKey)) {
      return value;
    }

    const valueKeys = this.normalizeDynamicValueKeys(configuredValueKey);
    if (!valueKeys.length) {
      return value;
    }

    const projectValue = (item: any): any =>
      item && typeof item === 'object'
        ? this.projectDynamicOptionValue(item, valueKeys, field.options_api?.value_defaults)
        : item;

    return Array.isArray(value)
      ? value.map(projectValue)
      : projectValue(value);
  }

  private getValidatorsFromField(field: DynamicField): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    if (field.required === true) {
      validators.push(Validators.required);
    }
    if (field.maxlength) {
      validators.push(Validators.maxLength(field.maxlength));
    }
    if (Array.isArray(field.validators)) {
      field.validators.forEach((validator: DynamicValidator) => {
        switch (validator.type) {
          case 'required':
            validators.push(Validators.required);
            break;
          case 'pattern':
            validators.push(Validators.pattern(validator.value));
            break;
          case 'min':
            validators.push(Validators.min(validator.value));
            break;
          case 'max':
            validators.push(Validators.max(validator.value));
            break;
          case 'json':
            validators.push(this.jsonValidator());
            break;
        }
      });
      return validators;
    }
    if (field.validators?.required) {
      validators.push(Validators.required);
    }
    if (field.validators?.pattern) {
      validators.push(Validators.pattern(field.validators.pattern));
    }
    if (field.validators?.min !== undefined) {
      validators.push(Validators.min(field.validators.min));
    }
    if (field.validators?.max !== undefined) {
      validators.push(Validators.max(field.validators.max));
    }
    if (field.validators?.json) {
      validators.push(this.jsonValidator());
    }
    if (field.control_name === 'param_name') {
      validators.push(this.paramNameValidator());
    }
    return validators;
  }

  private getArrayValidatorsFromField(field: DynamicField): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    if (field.min_items) {
      validators.push(Validators.minLength(field.min_items));
    }
    const hasParamName = field.fields?.some(f => f.control_name === 'param_name');
    if (hasParamName) {
      validators.push(this.uniqueParamNameValidator('param_name'));
    }
    return validators;
  }

  private getFieldValidationMessages(field: DynamicField): any {
    const label = field.label || this.prettify(field.control_name);
    const messages: any = {
      required: `${label} is required.`,
      pattern: `${label} is invalid.`,
      min: `${label} is below the minimum allowed value.`,
      max: `${label} exceeds the maximum allowed value.`,
      json: `${label} must be valid JSON.`,
      targetSelectionRequired: `${label} is required.`,
      targetSelectionCollectorRequired: 'Collector is required for a direct target.',
      targetSelectionConnectionRequired: 'Connection type is required.',
      targetSelectionPort: 'Port must be a whole number between 1 and 65535.',
      targetSelectionCredentialRequired: 'Credential is required when selecting a credential.',
      paramName: `${label} must start with a letter or underscore, not a number or special character.`
    };
    if (Array.isArray(field.validators)) {
      field.validators.forEach((validator: DynamicValidator) => {
        if (validator.message) {
          messages[validator.type] = validator.message;
        }
      });
    }
    return messages;
  }
  private getAllValidationMessages(): string[] {
    const messages: string[] = [];
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.collectFieldMessages(this.nodeForm, tab.fields || [], messages);
    });
    return messages;
  }
  private paramNameValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value) {
        return null;
      }
      const invalid = /^[^a-zA-Z_]/.test(control.value);
      return invalid ? { paramName: true } : null;
    };
  }

  private uniqueParamNameValidator(controlName: string): ValidatorFn {
    return (array: AbstractControl): ValidationErrors | null => {
      const formArray = array as FormArray;
      const values = formArray.controls
        .map(group => (group as FormGroup).get(controlName)?.value)
        .filter(v => !!v);
      const hasDuplicates = values.some((v, i) => values.indexOf(v) !== i);
      return hasDuplicates ? { uniqueParamName: true } : null;
    };
  }

  private jsonValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (!control.value) {
        return null;
      }
      try {
        JSON.parse(control.value);
        return null;
      } catch {
        return { json: true };
      }
    };
  }


  private collectFieldMessages(form: FormGroup, fields: DynamicField[], messages: string[], prefix: string = ''): void {
    fields.forEach(field => {
      if (!this.evaluateVisibleWhen(field.visible_when, form)) {
        return;
      }

      if (this.getDynamicFieldType(field) === 'array') {
        const formArray = form.get(field.control_name) as FormArray;
        if (formArray) {
          if (formArray.errors?.['uniqueParamName']) {
            messages.push(`${field.label || field.control_name}: param_name must be unique across all items.`);
          }
          formArray.controls.forEach((control, index) => {
            this.collectFieldMessages(
              control as FormGroup,
              field.fields || [],
              messages,
              `${field.label || field.control_name}[${index + 1}]`
            );
          });
        }
        return;
      }

      if (this.getDynamicFieldType(field) === 'group') {
        const nestedGroup = form.get(field.control_name) as FormGroup;
        if (nestedGroup) {
          this.collectFieldMessages(
            nestedGroup,
            field.fields || [],
            messages,
            `${prefix ? `${prefix} > ` : ''}${field.label || field.control_name}`
          );
        }
        return;
      }

      const control = form.get(field.control_name);
      if (control?.invalid && control.errors) {
        const fieldMessages = this.getFieldValidationMessages(field);
        Object.keys(control.errors).forEach(errorKey => {
          const message = fieldMessages[errorKey] || `${field.control_name} is invalid.`;
          messages.push(prefix ? `${prefix} > ${message}` : message);
        });
      }
    });
  }
  private prettify(value: string): string {
    return (value || '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, ch => ch.toUpperCase());
  }

  getDynamicFieldType(field: DynamicField): string {
    return field?.type || (field?.fields?.length ? 'array' : 'text');
  }

  getDynamicControl(form: FormGroup, controlName: string): FormControl {
    return form.get(controlName) as FormControl;
  }

  getDynamicFormArray(form: FormGroup, controlName: string): FormArray {
    return form.get(controlName) as FormArray;
  }

  getDynamicFormGroup(form: FormGroup, controlName: string): FormGroup {
    return form.get(controlName) as FormGroup;
  }

  asDynamicFormGroup(control: AbstractControl): FormGroup {
    return control as FormGroup;
  }

  getDynamicOptions(field: DynamicField, form?: FormGroup): any[] {
    if (field.options_api && form) {
      const cacheKey = this.getDynamicOptionsCacheKey(field, form);
      return this.dynamicOptionStore[cacheKey] || field.options || [];
    }
    return Array.isArray(field?.options) ? field.options : [];
  }

  getDynamicSelectOptions(field: DynamicField, form?: FormGroup): any[] {
    const source = this.getDynamicOptions(field, form);
    const cached = this.selectOptionViews.get(field);
    const selection = field.remoteSearch ? form?.get(field.control_name)?.value : undefined;
    if (cached?.source === source && cached?.selection === selection) {
      return cached.options;
    }

    const options = source.map(option => ({
      label: this.getDynamicOptionLabel(option, field),
      value: this.getDynamicOptionValue(option, field),
      searchValue: option?.searchValue ?? this.readPath(option, field.options_api?.search_key || ''),
      description: option?.description,
      disabled: option?.disabled === true,
      rawOption: option?.optionData ?? option
    }));
    // Keep selected targets available as both chips and selected dropdown options.
    if (field.remoteSearch && Array.isArray(selection)) {
      selection.forEach(value => {
        if (!options.some(option => this.areDynamicOptionValuesEqual(option.value, value, field))) {
          options.push({
            label: this.getDynamicOptionLabel(value, field), value,
            searchValue: undefined, description: undefined, disabled: false, rawOption: value
          });
        }
      });
    }
    this.selectOptionViews.set(field, { source, selection, options });
    return options;
  }

  matchRemoteOption(): boolean {
    return true;
  }

  onDynamicOptionsSearch(field: DynamicField, form: FormGroup, term: string, dropdown?: NgSelectComponent): void {
    if (!field.remoteSearch) return;

    const stateKey = this.getFieldStateKey(field, form);
    const previous = this.remoteOptionSearches.get(stateKey);
    previous?.subscription?.unsubscribe();
    if (previous) this.dynamicOptionLoading[previous.cacheKey] = false;

    const cacheKey = this.getDynamicOptionsCacheKey(field, form);
    const query = (term || '').trim();
    const state = {
      term: query, cacheKey, dropdown: dropdown || previous?.dropdown,
      subscription: undefined as Subscription | undefined
    };
    this.remoteOptionSearches.set(stateKey, state);
    this.dynamicOptionLoading[cacheKey] = false;
    delete this.dynamicOptionErrors[cacheKey];

    const endpoint = this.resolveDynamicEndpoint(field, form);
    const dependency = field.options_api?.depends_on;
    if (!query || !endpoint || (dependency && !this.hasDynamicValue(form.get(dependency)?.value))) {
      this.dynamicOptionStore[cacheKey] = [];
      return;
    }

    this.dynamicOptionLoading[cacheKey] = true;
    state.subscription = timer(300).pipe(
      switchMap(() => this.fetchDynamicOptions(field, form, endpoint, query))
    ).subscribe({
      next: items => {
        this.dynamicOptionStore[cacheKey] = items;
        this.dynamicOptionLoading[cacheKey] = false;
        // Update ng-select's items before opening an initially empty dropdown.
        this.cdr.detectChanges();
        state.dropdown?.open();
      },
      error: () => {
        this.dynamicOptionLoading[cacheKey] = false;
        this.dynamicOptionErrors[cacheKey] = 'Unable to load options.';
      }
    });
  }

  private clearRemoteOptionSearches(): void {
    this.remoteOptionSearches.forEach(state => state.subscription?.unsubscribe());
    this.remoteOptionSearches.clear();
    this.targetSelectionRequests.forEach(subscription => subscription.unsubscribe());
    this.targetSelectionRequests.clear();
  }

  searchDynamicOption(term: string, option: any): boolean {
    const searchValues = [option?.label, option?.searchValue];
    const query = String(term || '').toLocaleLowerCase();
    return searchValues.some(value => String(value ?? '').toLocaleLowerCase().includes(query));
  }

  isDynamicOptionsLoading(field: DynamicField, form?: FormGroup): boolean {
    if (!field.options_api || !form) {
      return false;
    }

    const cacheKey = this.getDynamicOptionsCacheKey(field, form);
    return !!this.dynamicOptionLoading[cacheKey];
  }

  getDynamicOptionsError(field: DynamicField, form?: FormGroup): string {
    if (!field.options_api || !form) return '';
    return this.dynamicOptionErrors[this.getDynamicOptionsCacheKey(field, form)] || '';
  }

  retryDynamicOptions(field: DynamicField, form: FormGroup): void {
    if (field.remoteSearch) {
      const term = this.remoteOptionSearches.get(this.getFieldStateKey(field, form))?.term || '';
      this.onDynamicOptionsSearch(field, form, term);
      return;
    }
    const cacheKey = this.getDynamicOptionsCacheKey(field, form);
    delete this.dynamicOptionErrors[cacheKey];
    this.loadOptionsForField(field, form, true);
  }

  getDynamicOptionValue(option: any, field?: DynamicField): any {
    if (option === null || option === undefined || typeof option !== 'object') {
      return option ?? '';
    }

    if (field?.options_api) {
      const configuredValueKey = field.options_api.value_key;
      if (Array.isArray(configuredValueKey)) {
        const valueKeys = this.normalizeDynamicValueKeys(configuredValueKey);
        if (!valueKeys.length) {
          return option;
        }

        const source = option.value && typeof option.value === 'object'
          ? option.value
          : option;
        return this.projectDynamicOptionValue(source, valueKeys, field.options_api?.value_defaults);
      }

      const valueKey = configuredValueKey?.trim();
      if (!valueKey) {
        // Legacy dynamic fields with an empty/missing value_key store the
        // complete API object. Stringifying it breaks restored selections and
        // changes the payload sent when an old form is saved again.
        return option;
      }

      const val = this.readPath(option, valueKey);
      if (val !== undefined) return val;
    }

    // Static selects can store an object, such as an agent model configuration.
    // Preserve that object when restoring or saving a selected value with an id.
    if (option.value === undefined && field?.options?.some(item =>
      item?.value && typeof item.value === 'object'
    )) {
      return option;
    }

    return option.value ?? option.uuid ?? option.id ?? option.name ?? option;
  }

  getDynamicOptionLabel(option: any, field?: DynamicField): string {
    if (option === null || option === undefined || typeof option !== 'object') {
      return String(option);
    }

    const configuredLabel = field?.options_api?.label_key
      ? this.readPath(option, field.options_api.label_key)
      : undefined;
    const label = configuredLabel ?? option.label ?? option.name ?? option.display_name ?? option.account_name ?? String(option);

    if (field?.remoteSearch) {
      const target = option.value && typeof option.value === 'object' ? option.value : option;
      const name = String(target.name ?? label);
      const ip = target.ip_address ?? option.ip_address;
      return ip && !name.endsWith(`( ${ip} )`) ? `${name} ( ${ip} )` : name;
    }

    return String(label);
  }

  isLLMModelField(field: DynamicField): boolean {
    return field?.optionTemplate === 'llm_model';
  }

  isUnityModelOption(item: any): boolean {
    return item?.value?.llm_integ === 'AUTO';
  }

  getLLMModelName(item: any): string {
    const label = String(item?.label || '');
    return this.isUnityModelOption(item) ? label : label.toUpperCase();
  }

  getLLMModelIcon(item: any): string {
    if (this.isUnityModelOption(item)) {
      return 'static/favicon.ico';
    }

    const providerIcons: Record<string, string> = {
      google: 'gemini.svg',
      anthropic: 'claude-color.svg',
      groq: 'grok.svg',
      openai: 'openai.svg'
    };
    const provider = String(item?.rawOption?.provider || '').toLowerCase();
    const icon = providerIcons[provider] || providerIcons.openai;
    return `${environment.assetsUrl}external-brand/ai-models/${icon}`;
  }

  getLLMModelMultiplier(item: any): string {
    return item?.rawOption?.cost_multiplier
      ? String(item.rawOption.cost_multiplier)
      : '';
  }

  getDynamicOptionCompareWith(field: DynamicField): (left: any, right: any) => boolean {
    let comparator = this.dynamicOptionComparators.get(field);
    if (!comparator) {
      comparator = (left: any, right: any): boolean =>
        this.areDynamicOptionValuesEqual(left, right, field);
      this.dynamicOptionComparators.set(field, comparator);
    }
    return comparator;
  }

  getDynamicTooltip(field: DynamicField): string {
    return field?.helpText || '';
  }

  isDynamicFieldVisible(field: DynamicField, form: FormGroup): boolean {
    if (!field || !form) return false;
    const visible = this.evaluateVisibleWhen(field.visible_when, form);

    if (!visible && field.clear_on_hide !== false) {
      const control = form.get(field.control_name);
      if (control && this.hasDynamicValue(control.value)) {
        setTimeout(() => {
          control instanceof FormGroup || control instanceof FormArray
            ? control.reset()
            : control.setValue('');
          this.refreshFormErrors();
        });
      }
    }

    return visible;
  }

  private hasDynamicValue(value: any): boolean {
    if (Array.isArray(value)) {
      return value.some(item => this.hasDynamicValue(item));
    }
    if (value && typeof value === 'object') {
      return Object.values(value).some(item => this.hasDynamicValue(item));
    }
    return value !== '' && value !== null && value !== undefined && value !== false;
  }

  private initializeDynamicOptions(): void {
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.walkFieldContexts(this.nodeForm, tab.fields || [], (field, form) => {
        if (!field.options_api || field.remoteSearch) {
          return;
        }

        if (!this.evaluateVisibleWhen(field.visible_when, form)) {
          return;
        }

        const cacheKey = this.getDynamicOptionsCacheKey(field, form);

        // ← If already in service cache, sync to local store and skip API
        const cached = this.containerSvc.getOptionCache(cacheKey);
        if (cached) {
          const options = this.mergeDynamicOptions(field, this.mapDynamicOptions(cached, field));
          this.dynamicOptionStore[cacheKey] = options;
          this.reconcileDynamicOptionValue(field, form, options);
          return;
        }

        const dependsOn = field.options_api.depends_on;
        if (!dependsOn || dependsOn === '') {
          this.loadOptionsForField(field, form);
          return;
        }

        const dependsValue = form.get(dependsOn)?.value;
        if (dependsValue !== undefined && dependsValue !== null && dependsValue !== '') {
          this.loadOptionsForField(field, form);
        }
      });
    });
  }

  private initializeTargetSelectionOptions(): void {
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.walkFieldContexts(this.nodeForm, tab.fields || [], (field, form) => {
        if (this.getDynamicFieldType(field) !== 'target_selection') return;
        if (!this.evaluateVisibleWhen(field.visible_when, form)) return;

        // Target values contain the display fields, so an existing selection can
        // render immediately without downloading the complete inventory first.
        const group = form.get(field.control_name);
        const targetSource = group instanceof FormGroup
          ? group.get('target_source')?.value
          : null;
        const selectedTargets = group instanceof FormGroup ? group.get('target')?.value : null;
        const targetConfig = this.getTargetSelectionApi(field, 'target');
        const targetValues = Array.isArray(selectedTargets) ? selectedTargets : [selectedTargets];
        const seededTargets = targetValues
          .filter(value => value && typeof value === 'object')
          .map(value => ({
            label: this.readPath(value, targetConfig?.label_key || 'name') ?? value.name ?? value.label,
            value,
            searchValue: this.readPath(value, targetConfig?.label_key || 'name') ?? value.name ?? value.label
          }))
          .filter(option => option.label !== undefined && option.label !== null);
        const optionsByKind = this.targetSelectionOptions.get(field) || {};
        if (seededTargets.length && !Object.prototype.hasOwnProperty.call(optionsByKind, 'target')) {
          optionsByKind.target = seededTargets;
        }
        const selectedGroup = targetSource === 'INVENTORY_GROUP' && group instanceof FormGroup
          ? group.get('target')?.value
          : null;
        if (selectedGroup && typeof selectedGroup === 'object' && selectedGroup.name &&
          !Object.prototype.hasOwnProperty.call(optionsByKind, 'group')) {
          optionsByKind.group = [{
            label: selectedGroup.name,
            value: selectedGroup,
            searchValue: selectedGroup.name
          }];
        }
        this.targetSelectionOptions.set(field, optionsByKind);
        // A saved group may contain only its UUID. Resolve it through the
        // configured group options API so the dropdown can display its label.
        if (selectedGroup && targetSource === 'INVENTORY_GROUP' &&
          !(typeof selectedGroup === 'object' && selectedGroup.name)) {
          this.loadTargetSelectionOptions(field, form, 'group');
        }

        // Credentials are persisted as UUIDs, so ng-select cannot render their
        // names in edit mode until the matching remote options are available.
        // Load them eagerly only when the saved selection is currently in use.
        const selectedCredential = group instanceof FormGroup
          ? group.get('credential')?.value
          : null;
        const credentialSource = group instanceof FormGroup
          ? group.get('credential_source')?.value
          : null;
        if (selectedCredential &&
          (targetSource === 'DIRECT' || credentialSource === 'SELECT')) {
          this.loadTargetSelectionOptions(field, form, 'credential');
        }
      });
    });
  }

  getTargetSelectionOptions(field: DynamicField, kind: string): any[] {
    return this.targetSelectionOptions.get(field)?.[kind] || [];
  }

  isTargetSelectionLoading(field: DynamicField, kind: string): boolean {
    return !!this.targetSelectionLoading.get(field)?.[kind];
  }

  getTargetSelectionError(field: DynamicField, kind: string): string {
    return this.targetSelectionErrors.get(field)?.[kind] || '';
  }

  compareTargetSelectionValues = (left: any, right: any): boolean => {
    if (left === right) return true;
    if (left === null || left === undefined || right === null || right === undefined) return false;

    // With bindValue and compareWith, ng-select passes the complete option as
    // the first argument and the bound form value as the second argument.
    const leftValue = typeof left === 'object' && left.uuid === undefined && left.id === undefined &&
      Object.prototype.hasOwnProperty.call(left, 'value') ? left.value : left;
    const rightValue = typeof right === 'object' && right.uuid === undefined && right.id === undefined &&
      Object.prototype.hasOwnProperty.call(right, 'value') ? right.value : right;
    const leftIdentity = typeof leftValue === 'object'
      ? leftValue.uuid ?? leftValue.id
      : leftValue;
    const rightIdentity = typeof rightValue === 'object'
      ? rightValue.uuid ?? rightValue.id
      : rightValue;

    if (leftIdentity !== undefined && rightIdentity !== undefined &&
      typeof leftIdentity !== 'object' && typeof rightIdentity !== 'object') {
      return String(leftIdentity) === String(rightIdentity);
    }
    return JSON.stringify(leftValue) === JSON.stringify(rightValue);
  };

  private refreshTargetSelectionControlValue(
    field: DynamicField,
    form: FormGroup,
    kind: string,
    options: Array<{ label: string; value: any }>
  ): void {
    const group = form?.get(field.control_name);
    if (!(group instanceof FormGroup)) return;

    const control = group.get(kind === 'group' ? 'target' : kind);
    if (!control || control.value === null || control.value === undefined) return;

    const config = this.getTargetSelectionApi(field, kind);
    const findOptionValue = (savedValue: any): any => {
      const savedIdentity = this.getTargetSelectionIdentifier(savedValue, config);
      const match = (options || []).find(option =>
        String(this.getTargetSelectionIdentifier(option.value, config)) === String(savedIdentity)
      );
      return match ? (kind === 'target' ? match.value : kind === 'group' ? savedValue : match) : savedValue;
    };
    const value = Array.isArray(control.value)
      ? control.value.map(findOptionValue)
      : findOptionValue(control.value);
    control.setValue(value, { emitEvent: false });
  }

  retryTargetSelectionOptions(field: DynamicField, form: FormGroup, kind: string): void {
    this.loadTargetSelectionOptions(field, form, kind, true);
  }

  onTargetSelectionSearch(
    field: DynamicField,
    form: FormGroup,
    kind: string,
    term: string,
    dropdown?: NgSelectComponent
  ): void {
    this.loadTargetSelectionOptions(field, form, kind, true, (term || '').trim(), dropdown);
  }

  onTargetSelectionOpen(field: DynamicField, form: FormGroup, kind: string): void {
    this.loadTargetSelectionOptions(field, form, kind);
  }

  onTargetConnectionTypeChange(field: DynamicField, form: FormGroup): void {
    const group = this.getDynamicFormGroup(form, field.control_name);
    const selectedType = group?.get('connection_type')?.value;
    const connection = (field.target_selection_ui?.connection_types || [])
      .find(item => item.value === selectedType);
    if (connection?.port !== undefined) {
      group.get('port')?.setValue(connection.port);
    }
    this.reloadTargetSelectionDependencies(field, form, 'connection_type');
    this.refreshFormErrors();
  }

  onTargetSourceChange(field: DynamicField, form: FormGroup): void {
    const group = this.getDynamicFormGroup(form, field.control_name);
    const source = group?.get('target_source')?.value;
    if (!group || !['INVENTORY', 'INVENTORY_GROUP', 'DIRECT'].includes(source)) return;

    const modeValues = this.targetSelectionModeValues.get(group) || {};
    const previousSource = modeValues._active_source;
    if (previousSource && previousSource !== source) {
      modeValues[previousSource] = previousSource === 'DIRECT'
        ? {
          target: group.get('target')?.value,
          collector: group.get('collector')?.value,
          connection_type: group.get('connection_type')?.value,
          port: group.get('port')?.value,
          credential: group.get('credential')?.value
        }
        : {
          target: group.get('target')?.value,
          connection_type: group.get('connection_type')?.value,
          port: group.get('port')?.value,
          credential_source: group.get('credential_source')?.value,
          credential: group.get('credential')?.value
        };
    }

    const restored = modeValues[source] || {};
    const defaults = field.default && typeof field.default === 'object' ? field.default : {};
    modeValues._active_source = source;
    this.targetSelectionModeValues.set(group, modeValues);
    group.get('connection_type')?.setValue(restored.connection_type ?? defaults.connection_type ?? 'SSH');
    group.get('port')?.setValue(restored.port ?? defaults.port ?? 22);

    if (source === 'INVENTORY') {
      group.get('target')?.setValue(restored.target ?? []);
      group.get('credential_source')?.setValue(restored.credential_source ?? 'AUTO');
      group.get('credential')?.setValue(restored.credential ?? null);
    } else if (source === 'INVENTORY_GROUP') {
      group.get('target')?.setValue(restored.target ?? null);
      group.get('credential_source')?.setValue(restored.credential_source ?? 'AUTO');
      group.get('credential')?.setValue(restored.credential ?? null);
    } else {
      group.get('target')?.setValue(restored.target ?? '');
      group.get('collector')?.setValue(restored.collector ?? null);
      group.get('credential_source')?.setValue('SELECT');
      group.get('credential')?.setValue(restored.credential ?? null);
    }

    this.reloadTargetSelectionDependencies(field, form, 'target_source');
    this.refreshFormErrors();
  }

  onTargetCredentialSourceChange(field: DynamicField, form: FormGroup): void {
    const group = this.getDynamicFormGroup(form, field.control_name);
    if (group?.get('credential_source')?.value === 'AUTO') {
      group.get('credential')?.setValue(null);
    }
    this.reloadTargetSelectionDependencies(field, form, 'credential_source');
    this.refreshFormErrors();
  }

  onTargetGroupChange(field: DynamicField, form: FormGroup): void {
    const group = this.getDynamicFormGroup(form, field.control_name);
    const target = group?.get('target');
    if (!target) return;

    target.setValue(this.getTargetSelectionIdentifier(
      target.value,
      field.target_selection_ui?.group_options_api
    ), { emitEvent: false });
    this.refreshFormErrors();
  }

  private loadTargetSelectionOptions(
    field: DynamicField,
    form: FormGroup,
    kind: string,
    force = false,
    searchTerm?: string,
    dropdown?: NgSelectComponent
  ): void {
    const config = this.getTargetSelectionApi(field, kind);
    if (!config?.endpoint) return;

    const dependencies = Array.isArray(config.depends_on)
      ? config.depends_on
      : config.depends_on ? [config.depends_on] : [];
    const targetSelectionControl = form?.get(field.control_name);
    const targetSelectionValue = typeof (targetSelectionControl as any)?.getRawValue === 'function'
      ? (targetSelectionControl as any).getRawValue()
      : targetSelectionControl?.value;
    const context = {
      ...(this.nodeForm?.getRawValue() || {}),
      ...(form?.getRawValue() || {}),
      ...(targetSelectionValue && typeof targetSelectionValue === 'object'
        ? targetSelectionValue
        : {})
    };
    if (dependencies.some(key => {
      const dependencyValue = this.readPath(context, key);
      return dependencyValue === undefined || dependencyValue === null || dependencyValue === '';
    })) {
      const optionsByKind = this.targetSelectionOptions.get(field) || {};
      optionsByKind[kind] = [];
      this.targetSelectionOptions.set(field, optionsByKind);
      return;
    }

    const optionsByKind = this.targetSelectionOptions.get(field) || {};
    const fetchedByKind = this.targetSelectionFetched.get(field) || {};
    if (!force && fetchedByKind[kind]) return;

    const requestKey = `${this.getFieldStateKey(field, form)}:${kind}`;
    this.targetSelectionRequests.get(requestKey)?.unsubscribe();

    const loadingByKind = this.targetSelectionLoading.get(field) || {};
    loadingByKind[kind] = true;
    this.targetSelectionLoading.set(field, loadingByKind);

    const errorsByKind = this.targetSelectionErrors.get(field) || {};
    delete errorsByKind[kind];
    this.targetSelectionErrors.set(field, errorsByKind);

    const endpoint = resolveEndpointTemplate(config.endpoint, context);
    const requestParams = Object.entries(config.params || config.static_params || {}).reduce(
      (params, [key, value]) => ({
        ...params,
        [key]: typeof value === 'string' ? resolveEndpointTemplate(value, context) : value
      }),
      {} as Record<string, any>
    );
    const isSearchRequest = searchTerm !== undefined;
    if (searchTerm) {
      requestParams[config.query_param || config.search_key || 'search'] = searchTerm;
    }
    const request = config.method === 'POST'
      ? this.http.post<any>(endpoint, requestParams)
      : this.http.get<any>(endpoint, { params: this.toHttpParams(requestParams) });

    const requestStream = isSearchRequest
      ? timer(300).pipe(switchMap(() => request))
      : request;
    const subscription = requestStream.pipe(takeUntil(this.ngUnsubscribe)).subscribe({
      next: response => {
        const mappedOptions = this.mapTargetSelectionOptions(
          this.extractOptionItems(response, config.data_path),
          config
        );
        const group = form.get(field.control_name);
        const selectedValue = group instanceof FormGroup
          ? group.get(kind === 'group' ? 'target' : kind)?.value
          : null;
        const selectedValues = Array.isArray(selectedValue) ? selectedValue : [selectedValue];
        const selectedOptions = (optionsByKind[kind] || []).filter(option =>
          selectedValues.some(value =>
            String(this.getTargetSelectionIdentifier(option.value, config)) ===
            String(this.getTargetSelectionIdentifier(value, config))
          )
        );
        optionsByKind[kind] = [...mappedOptions, ...selectedOptions].filter((option, index, options) =>
          options.findIndex(candidate =>
            String(this.getTargetSelectionIdentifier(candidate.value, config)) ===
            String(this.getTargetSelectionIdentifier(option.value, config))
          ) === index
        );
        loadingByKind[kind] = false;
        fetchedByKind[kind] = !isSearchRequest;
        this.targetSelectionOptions.set(field, optionsByKind);
        this.targetSelectionLoading.set(field, loadingByKind);
        this.targetSelectionFetched.set(field, fetchedByKind);
        // Let ng-select receive the new items before rewriting the edit value.
        // Otherwise it creates selected placeholders with empty labels.
        this.cdr.detectChanges();
        this.refreshTargetSelectionControlValue(field, form, kind, optionsByKind[kind]);
        this.cdr.detectChanges();
        if (isSearchRequest && dropdown) {
          // ng-select can keep its previous empty filteredItems collection even
          // after the async [items] input changes. Refresh its panel directly;
          // calling dropdown.filter() would emit another search request.
          dropdown.itemsList.filter(searchTerm || '');
          if (dropdown.isOpen) {
            dropdown.itemsList.markSelectedOrDefault(dropdown.markFirst);
            dropdown.detectChanges();
          } else {
            dropdown.open();
          }
        }
      },
      error: () => {
        optionsByKind[kind] = [];
        loadingByKind[kind] = false;
        errorsByKind[kind] = 'Unable to load options.';
        this.targetSelectionOptions.set(field, optionsByKind);
        this.targetSelectionLoading.set(field, loadingByKind);
        this.targetSelectionErrors.set(field, errorsByKind);
        this.cdr.detectChanges();
      }
    });
    this.targetSelectionRequests.set(requestKey, subscription);
  }

  private getTargetSelectionApi(field: DynamicField, kind: string): TargetSelectionOptionsApi | undefined {
    const ui = field.target_selection_ui;
    switch (kind) {
      case 'target': return ui?.target_options_api;
      case 'group': return ui?.group_options_api;
      case 'collector': return ui?.collector_options_api;
      case 'credential': return ui?.credential_options_api;
      default: return undefined;
    }
  }

  private reloadTargetSelectionDependencies(
    field: DynamicField,
    form: FormGroup,
    changedControlName: string
  ): void {
    ['target', 'group', 'collector', 'credential'].forEach(kind => {
      const config = this.getTargetSelectionApi(field, kind);
      const dependencies = Array.isArray(config?.depends_on)
        ? config.depends_on
        : config?.depends_on ? [config.depends_on] : [];
      if (dependencies.some(dependency =>
        dependency === changedControlName || dependency.endsWith(`.${changedControlName}`)
      )) {
        const group = this.getDynamicFormGroup(form, field.control_name);
        if (kind === 'target' && group?.get('target_source')?.value === 'INVENTORY') {
          group.get('target')?.setValue([], { emitEvent: false });
        }
        if (this.targetSelectionFetched.get(field)?.[kind]) {
          this.loadTargetSelectionOptions(field, form, kind, true);
        }
      }
    });
  }

  private mapTargetSelectionOptions(items: any[], config: TargetSelectionOptionsApi): any[] {
    const labelKey = config.label_key || 'label';
    const valueKeys = Array.isArray(config.value_key)
      ? this.normalizeDynamicValueKeys(config.value_key)
      : [];
    const valueKey = typeof config.value_key === 'string' ? config.value_key.trim() : '';
    return (items || []).map(item => {
      const label = this.readPath(item, labelKey) ?? item?.label ?? item?.name ?? String(item);
      return {
        label,
        value: valueKeys.length
          ? this.projectDynamicOptionValue(item, valueKeys)
          : valueKey ? (this.readPath(item, valueKey) ?? item) : item,
        searchValue: this.readPath(item, labelKey) ?? label
      };
    });
  }

  private loadDependentOptionsForFormGroup(targetForm: FormGroup, changedControlName: string): void {
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.walkFieldContexts(this.nodeForm, tab.fields || [], (field, form) => {
        if (form !== targetForm) {
          return;
        }
        if (['select', 'multiselect'].includes(this.getDynamicFieldType(field)) && field.options_api?.depends_on === changedControlName) {
          const isVisible = this.evaluateVisibleWhen(field.visible_when, form);
          if (isVisible || field.remoteSearch) {
            this.loadOptionsForField(field, form);
          }
        }
      });
    });
  }

  private walkFieldContexts(
    form: FormGroup,
    fields: DynamicField[],
    callback: (field: DynamicField, currentForm: FormGroup) => void
  ): void {
    (fields || []).forEach(field => {
      callback(field, form);

      if (this.getDynamicFieldType(field) === 'array') {
        const formArray = form.get(field.control_name) as FormArray;
        if (!formArray?.controls?.length) {
          return;
        }

        formArray.controls.forEach(control => {
          const rowFields = (control as any)._rowFields || field.fields || [];
          this.walkFieldContexts(control as FormGroup, rowFields, callback);
        });
      }

      if (this.getDynamicFieldType(field) === 'group') {
        const nestedGroup = form.get(field.control_name) as FormGroup;
        if (nestedGroup) {
          this.walkFieldContexts(nestedGroup, field.fields || [], callback);
        }
      }
    });
  }

  private mergeDynamicOptions(field: DynamicField, options: any[]): any[] {
    return [...(field.options || []), ...options].filter((option, index, all) =>
      all.findIndex(candidate => this.areDynamicOptionValuesEqual(
        this.getDynamicOptionValue(candidate, field),
        this.getDynamicOptionValue(option, field), field
      )) === index
    );
  }

  private loadOptionsForField(field: DynamicField, form: FormGroup, force = false): void {
    if (field.remoteSearch) {
      this.onDynamicOptionsSearch(field, form, '');
      return;
    }
    const endpoint = this.resolveDynamicEndpoint(field, form);
    const cacheKey = this.getDynamicOptionsCacheKey(field, form);
    const control = form.get(field.control_name);

    if (!endpoint) {
      this.containerSvc.setOptionCache(cacheKey, []);  // ← replace this.dynamicOptionStore[cacheKey] = []
      return;
    }

    // ← Check service cache first, skip API call if already loaded
    const cached = force ? null : this.containerSvc.getOptionCache(cacheKey);
    if (cached) {
      const options = this.mergeDynamicOptions(field, this.mapDynamicOptions(cached, field));
      this.dynamicOptionStore[cacheKey] = options;
      this.reconcileDynamicOptionValue(field, form, options);
      return;
    }

    if (this.dynamicOptionLoading[cacheKey]) {
      return;
    }

    this.dynamicOptionLoading[cacheKey] = true;
    delete this.dynamicOptionErrors[cacheKey];
    const valueBeforeLoad = control?.value;

    this.fetchDynamicOptions(field, form, endpoint).subscribe({
      next: (items: any[]) => {
        this.containerSvc.setOptionCache(cacheKey, items);
        const options = this.mergeDynamicOptions(field, items);
        this.dynamicOptionStore[cacheKey] = options;
        this.dynamicOptionLoading[cacheKey] = false;
        delete this.dynamicOptionErrors[cacheKey];
        this.reconcileDynamicOptionValue(field, form, options, valueBeforeLoad);
      },
      error: () => {
        this.containerSvc.setOptionCache(cacheKey, []);
        this.dynamicOptionStore[cacheKey] = field.options || [];
        this.dynamicOptionLoading[cacheKey] = false;
        this.dynamicOptionErrors[cacheKey] = 'Unable to load options.';
      }
    });
  }

  private resolveFormApiEndpoint(field: DynamicField, form: FormGroup): string {
    const config = field.form_api;
    if (!config?.endpoint) return '';

    const dependsOn = config.depends_on;
    if (!dependsOn || !dependsOn.trim()) {   // ← blank depends_on, no placeholder to fill
      return config.endpoint;
    }

    const dependsValue = form.get(dependsOn)?.value;
    return config.endpoint.replace(`{${dependsOn}}`, dependsValue ?? '');
  }

  private loadFormApiForField(field: DynamicField, form: FormGroup): void {
    const config = field.form_api;
    if (!config) return;

    const dependsOn = config.depends_on;

    // ← depends_on blank => use static form_data sitting next to form_api in JSON
    if (!dependsOn || !dependsOn.trim()) {
      console.log(`form_data (static) for ${field.control_name}:`, field.form_data);
      return;
    }

    const dependsValue = form.get(dependsOn)?.value;
    if (dependsValue === undefined || dependsValue === null || dependsValue === '') {
      if (this.getDynamicFieldType(field) === 'group') {
        this.replaceDynamicGroupFields(field, form, []);
      }
      return; // nothing selected yet, don't call
    }

    if (this.getDynamicFieldType(field) === 'group' &&
      field._formApiLoadedFor === dependsValue && field.fields) {
      return;
    }

    const endpoint = this.resolveFormApiEndpoint(field, form);
    if (!endpoint) return;

    if (this.getDynamicFieldType(field) === 'group' &&
      field._formApiLoadedFor !== undefined && field._formApiLoadedFor !== dependsValue) {
      this.replaceDynamicGroupFields(field, form, []);
    }
    field._formApiLoading = true;
    field._formApiLoadedFor = dependsValue;
    this.http.get<any>(endpoint).pipe(takeUntil(this.ngUnsubscribe)).subscribe({
      next: (response) => {
        if (field._formApiLoadedFor !== dependsValue) return;
        if (this.getDynamicFieldType(field) === 'group') {
          const fields = Array.isArray(response) ? response : (response?.results || response?.data || []);
          this.replaceDynamicGroupFields(field, form, this.normalizeFields(fields));
          // form_api fields do not exist when the schema's first option-loading
          // pass runs. Hydrate API-backed children after inserting the group.
          this.initializeDynamicOptions();
        }
        field._formApiLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        if (field._formApiLoadedFor !== dependsValue) return;
        if (this.getDynamicFieldType(field) === 'group') {
          this.replaceDynamicGroupFields(field, form, []);
        }
        field._formApiLoadedFor = undefined;
        field._formApiLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private replaceDynamicGroupFields(
    field: DynamicField,
    parentForm: FormGroup,
    fields: DynamicField[]
  ): void {
    const currentGroup = parentForm.get(field.control_name) as FormGroup;
    const initialGroupValue = this.getInitialSchemaFieldValue(field.control_name);
    const currentGroupValue = currentGroup?.getRawValue?.() || {};
    const currentValue = {
      ...(initialGroupValue && typeof initialGroupValue === 'object' ? initialGroupValue : {}),
      ...(currentGroupValue && typeof currentGroupValue === 'object' ? currentGroupValue : {})
    };

    field.fields = fields;
    const replacement = this.createFieldGroup(fields, currentValue);
    if (field.disabled === true || this.isViewMode) {
      replacement.disable({ emitEvent: false });
    }
    parentForm.setControl(field.control_name, replacement);
    this.restoreFieldModes(replacement, fields);
    this.ensureFieldValidationState(field);
    this.refreshFormErrors();
  }

  private getInitialSchemaFieldValue(controlName: string): any {
    return this.initialValues?.[controlName] ??
      this.initialValues?.properties?.[controlName] ??
      this.initialValues?.settings?.[controlName];
  }

  private loadDependentFormApiForFormGroup(targetForm: FormGroup, changedControlName: string): void {
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.walkFieldContexts(this.nodeForm, tab.fields || [], (field, form) => {
        if (form !== targetForm) return;
        const supportsDependentFormApi = field.type === 'filter' ||
          field.type === 'condition' || this.getDynamicFieldType(field) === 'group';
        if (supportsDependentFormApi && field.form_api?.depends_on === changedControlName) {
          this.loadFormApiForField(field, form);
        }
      });
    });
  }

  hasFormApiDependencyValue(field: DynamicField, form: FormGroup): boolean {
    const dependsOn = field.form_api?.depends_on;
    if (!dependsOn) return true;
    const value = form.get(dependsOn)?.value;
    return value !== undefined && value !== null && value !== '';
  }

  getFormApiEmptyText(field: DynamicField, form: FormGroup): string {
    if (this.hasFormApiDependencyValue(field, form)) {
      return 'No fields are configured for the selected value.';
    }
    return `Select ${this.prettify(field.form_api?.depends_on || 'a value')} to load fields.`;
  }

  private fetchDynamicOptions(field: DynamicField, form: FormGroup, endpoint: string, query?: string): Observable<any[]> {
    const config = field.options_api;
    const params = query === undefined ? config?.static_params : {
      ...config?.static_params,
      [config?.query_param || 'search']: query
    };
    const request = config?.method === 'POST'
      ? this.http.post<any>(endpoint, params || {})
      : this.http.get<any>(endpoint, { params: this.toHttpParams(params) });
    return request.pipe(map(response => this.extractAndMapOptions(response, field)));
  }

  private toHttpParams(values?: Record<string, any>): HttpParams {
    return Object.entries(values || {}).reduce(
      (params, [key, value]) => value === undefined || value === null ? params : params.set(key, String(value)),
      new HttpParams()
    );
  }

  private resolveDynamicEndpoint(field: DynamicField, form: FormGroup): string {
    const config = field.options_api;
    if (!config) {
      return '';
    }

    const dependsValue = config.depends_on
      ? form.get(config.depends_on)?.value
      : undefined;
    const endpointByValue = config.endpoint_by_value;

    let endpoint = config.endpoint || '';

    if (endpointByValue && dependsValue !== undefined && dependsValue !== null) {
      const exactEndpoint = endpointByValue[String(dependsValue)];
      if (exactEndpoint) {
        endpoint = exactEndpoint;
      }

      if (!exactEndpoint) {
        const normalizedDependency = String(dependsValue).trim().toUpperCase();
        const matchingKey = Object.keys(endpointByValue).find(
          key => key.trim().toUpperCase() === normalizedDependency
        );
        if (matchingKey) {
          endpoint = endpointByValue[matchingKey];
        }
      }
    }

    if (endpointByValue && !config.depends_on?.trim()) {
      const endpoints = Object.values(endpointByValue).filter(Boolean);
      if (endpoints.length === 1) {
        endpoint = endpoints[0];
      }
    }

    const context = {
      ...(this.nodeForm?.getRawValue() || {}),
      ...(form?.getRawValue() || {})
    };
    return resolveEndpointTemplate(endpoint, context);
  }

  private reconcileDynamicOptionValue(
    field: DynamicField,
    form: FormGroup,
    options: any[],
    savedValue: any = form.get(field.control_name)?.value
  ): void {
    const control = form.get(field.control_name);
    if (!control || !field.options_api) {
      return;
    }

    const optionValues = (options || []).map(option => ({
      identity: this.getDynamicOptionIdentity(option, field),
      value: this.getDynamicOptionValue(option, field)
    }));
    const findOptionValue = (value: any): any => {
      const comparableValue = this.getDynamicOptionIdentity(value, field);
      const match = optionValues.find(optionValue =>
        String(optionValue.identity) === String(comparableValue)
      );
      return match?.value;
    };

    if (Array.isArray(savedValue)) {
      const normalizedValues = savedValue
        .map(value => findOptionValue(value) ?? value);
      const isUnchanged = normalizedValues.length === savedValue.length &&
        normalizedValues.every((value, index) => value === savedValue[index]);
      if (!isUnchanged) {
        control.setValue(normalizedValues);
      }
      return;
    }

    if (savedValue === undefined || savedValue === null || savedValue === '') {
      return;
    }

    // A select can also contain an expression instead of a concrete option.
    // Loading its option list must not discard that saved expression.
    if (this.isExpressionValue(savedValue)) {
      return;
    }

    const normalizedValue = findOptionValue(savedValue);
    if (normalizedValue !== undefined && normalizedValue !== savedValue) {
      // Use the fetched option value/instance so Angular can render a restored
      // selection whether the API config stores a scalar or the full object.
      control.setValue(normalizedValue);
    }
  }

  private getDynamicOptionIdentity(value: any, field?: DynamicField): any {
    if (typeof value === 'string' && /^[\[{]/.test(value.trim())) {
      try {
        return this.getDynamicOptionIdentity(JSON.parse(value), field);
      } catch {
        // The value is an ordinary string that only resembles JSON.
      }
    }

    if (value === null || value === undefined || typeof value !== 'object') {
      return value;
    }

    if (Object.prototype.hasOwnProperty.call(value, 'label') && Object.prototype.hasOwnProperty.call(value, 'value')) {
      value = value.value;
      if (value === null || value === undefined || typeof value !== 'object') {
        return value;
      }
    }

    // API response shapes can evolve while the selected value stored in a
    // workflow remains older or contains fewer projected fields. Prefer a
    // stable identifier before comparing a configured multi-key projection.
    const stableIdentity = value.uuid ?? value.id;
    if (stableIdentity !== undefined && stableIdentity !== null) {
      return stableIdentity;
    }

    const configuredValueKey = field?.options_api?.value_key;
    if (Array.isArray(configuredValueKey)) {
      const valueKeys = this.normalizeDynamicValueKeys(configuredValueKey);
      if (valueKeys.length) {
        const source = value.value && typeof value.value === 'object'
          ? value.value
          : value;
        return JSON.stringify(valueKeys.map(key => this.readPath(source, key)));
      }
    }

    const valueKey = typeof configuredValueKey === 'string'
      ? configuredValueKey.trim()
      : '';
    if (valueKey) {
      const configuredValue = this.readPath(value, valueKey);
      if (configuredValue !== undefined) {
        return configuredValue;
      }
    }

    const fallbackIdentity = value.value;
    if (fallbackIdentity !== undefined && fallbackIdentity !== null) {
      return fallbackIdentity;
    }

    const labelKey = field?.options_api?.label_key?.trim();
    if (labelKey) {
      const configuredLabel = this.readPath(value, labelKey);
      if (configuredLabel !== undefined && configuredLabel !== null) {
        return configuredLabel;
      }
    }

    return value.name ?? value.email ?? value.key ?? value.code ?? JSON.stringify(value);
  }

  private areDynamicOptionValuesEqual(left: any, right: any, field: DynamicField): boolean {
    if (left === right) {
      return true;
    }
    if (left === null || left === undefined || right === null || right === undefined) {
      return false;
    }

    const leftIdentity = this.getDynamicOptionIdentity(left, field);
    const rightIdentity = this.getDynamicOptionIdentity(right, field);
    if (typeof leftIdentity === 'object' || typeof rightIdentity === 'object') {
      return false;
    }

    return String(leftIdentity) === String(rightIdentity);
  }

  private getDynamicOptionsCacheKey(field: DynamicField, form: FormGroup): string {
    const endpoint = this.resolveDynamicEndpoint(field, form);
    const dependsValue = field.options_api?.depends_on
      ? form.get(field.options_api.depends_on)?.value
      : '';
    const fieldKey = field.remoteSearch ? this.getFieldStateKey(field, form) : field.control_name;
    return `${fieldKey}__${endpoint}__${String(dependsValue ?? '')}`;
  }

  private extractOptionItems(response: any, dataPath?: string): any[] {
    if (!dataPath) {
      if (Array.isArray(response)) {
        return response;
      }
      if (Array.isArray(response?.data)) {
        return response.data;
      }
      if (Array.isArray(response?.results)) {
        return response.results;
      }
      return [];
    }

    const value = this.readPath(response, dataPath);
    return Array.isArray(value) ? value : [];
  }

  private mapDynamicOptions(items: any[], field: DynamicField): any[] {
    const labelKey = field.options_api?.label_key || 'label';
    const searchKey = field.options_api?.search_key?.trim();
    const configuredValueKey = field.options_api?.value_key;
    const valueKeys = Array.isArray(configuredValueKey)
      ? this.normalizeDynamicValueKeys(configuredValueKey)
      : [];
    const valueKey = typeof configuredValueKey === 'string'
      ? configuredValueKey.trim()
      : '';

    // An empty value_key means the form value must be the complete API object.
    // Keep the raw items so the select's ngValue receives that object directly.
    if (!valueKey && !valueKeys.length) {
      return items || [];
    }

    return (items || []).map(item => {
      const label = field.remoteSearch ? this.getDynamicOptionLabel(item, field) :
        this.readPath(item, labelKey) ??
        item.label ??
        item.name ??
        item.account_name ??
        item.display_name ??
        String(item);

      if (valueKeys.length) {
        const source = item.value && typeof item.value === 'object'
          ? item.value
          : item;
        const value = this.projectDynamicOptionValue(source, valueKeys, field.options_api?.value_defaults);

        return {
          label,
          value,
          searchValue: searchKey ? this.readPath(item, searchKey) : label,
          optionData: item.optionData ?? item
        };
      }

      return {
        label,
        searchValue: searchKey ? this.readPath(item, searchKey) : label,
        value:
          this.readPath(item, valueKey) ??
          item.value ??
          item.uuid ??
          item.id ??
          item.name ??
          item
      };
    });
  }

  private normalizeDynamicValueKeys(valueKeys: string[]): string[] {
    return (valueKeys || [])
      .filter(key => typeof key === 'string')
      .map(key => key.trim())
      .filter(Boolean);
  }

  private projectDynamicOptionValue(
    item: any, valueKeys: string[], defaults: Record<string, any> = {}
  ): Record<string, any> {
    return valueKeys.reduce((result, key) => {
      const value = this.readPath(item, key);
      if (value !== undefined) {
        this.writePath(result, key, value);
      }
      return result;
    }, { ...defaults } as Record<string, any>);
  }

  private writePath(target: Record<string, any>, path: string, value: any): void {
    const keys = path.split('.').filter(Boolean);
    if (!keys.length) {
      return;
    }

    let current = target;
    keys.slice(0, -1).forEach(key => {
      if (!current[key] || typeof current[key] !== 'object' || Array.isArray(current[key])) {
        current[key] = {};
      }
      current = current[key];
    });
    current[keys[keys.length - 1]] = value;
  }

  private readPath(obj: any, path: string): any {
    if (!obj || !path) {
      return undefined;
    }

    return path.split('.').reduce((acc, key) => acc?.[key], obj);
  }

  private evaluateVisibleWhen(visibleWhen: any, form: FormGroup): boolean {
    if (!visibleWhen) {
      return true;
    }

    const conditions = Array.isArray(visibleWhen) ? visibleWhen : [visibleWhen];

    // logic lives on the object, not the array — so read from original if object, default 'all' for arrays
    const logic = Array.isArray(visibleWhen)
      ? (visibleWhen.find(c => c.logic)?.logic ?? 'all')
      : (visibleWhen.logic ?? 'all');

    const results = conditions.map(condition => {
      const key = condition.field ?? condition.control_name;
      const controlValue = form.get(key)?.value;

      if (condition.operator === 'neq') {
        return Array.isArray(condition.value)
          ? !condition.value.includes(controlValue)
          : controlValue !== condition.value;
      }

      if (condition.value !== undefined) {
        return Array.isArray(condition.value)
          ? condition.value.includes(controlValue)
          : controlValue === condition.value;
      }

      if (condition.not_value !== undefined) {
        return Array.isArray(condition.not_value)
          ? !condition.not_value.includes(controlValue)
          : controlValue !== condition.not_value;
      }

      return true;
    });
    return logic === 'any' ? results.some(Boolean) : results.every(Boolean);
  }

  isDynamicFieldRequired(field: DynamicField): boolean {
    if (field?.required === true) {
      return true;
    }

    if (Array.isArray(field?.validators)) {
      return field.validators.some(v => v?.type === 'required');
    }

    return field?.validators?.required === true;
  }

  removeDynamicArrayItem(field: DynamicField, index: number, form: FormGroup): void {
    const array = this.getDynamicFormArray(form, field.control_name);
    if (!array) {
      return;
    }

    array.removeAt(index);
    this.refreshFormErrors();
  }

  onDynamicFieldChange(field: DynamicField, form?: FormGroup): void {
    const currentForm = form || this.nodeForm;
    const currentFields: DynamicField[] = [];
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.walkFieldContexts(this.nodeForm, tab.fields || [], (candidate, candidateForm) => {
        if (candidateForm === currentForm) currentFields.push(candidate);
      });
    });
    this.reconcileVisibleControlTypes(currentForm, currentFields);
    this.loadDependentOptionsForFormGroup(currentForm, field.control_name);
    // A controlling field can make API-backed fields visible without being their
    // options_api dependency (for example, the human approval toggle).
    this.initializeDynamicOptions();
    // Conditional target selectors can be hidden during the initial schema
    // pass. Seed their saved display values when they become visible; each API
    // remains deferred until its dropdown is opened.
    this.initializeTargetSelectionOptions();
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      this.walkFieldContexts(this.nodeForm, tab.fields || [], (candidate, candidateForm) => {
        if (candidateForm === currentForm && this.getDynamicFieldType(candidate) === 'target_selection') {
          this.reloadTargetSelectionDependencies(candidate, candidateForm, field.control_name);
        }
      });
    });
    this.loadDependentFormApiForFormGroup(currentForm, field.control_name);
    this.refreshFormErrors();
  }

  getDynamicError(
    errors: any,
    field: DynamicField,
    arrayName?: string,
    index?: number,
    controlName?: string
  ): string {
    const key = controlName || field?.control_name;

    if (!errors || !key) {
      return '';
    }

    if (arrayName !== undefined && index !== undefined) {
      const arrayErrors = errors?.[arrayName];
      if (Array.isArray(arrayErrors)) {
        return arrayErrors[index]?.[key] || '';
      }
      return '';
    }

    return errors?.[key] || '';
  }

  getDynamicArrayErrors(errors: any, arrayName: string, index: number): any {
    const arrayErrors = errors?.[arrayName];
    return Array.isArray(arrayErrors) ? (arrayErrors[index] || {}) : {};
  }

  getDynamicGroupErrors(errors: any, groupName: string): any {
    return errors?.[groupName] || {};
  }

  // private refreshFormErrors(): void {
  //   this.formErrors = this.buildErrorsForTabs(this.nodeForm, this.dynamicSchema.tabs || []);
  // }

  private refreshFormErrors(): void {
    this.formErrors = this.buildErrorsForTabs(this.nodeForm, this.dynamicSchema.tabs || []);
  }

  private buildErrorsForTabs(form: FormGroup, tabs: DynamicTab[]): any {
    const result: any = {};

    tabs.forEach(tab => {
      const tabErrors = this.buildErrorsForFields(form, tab.fields || []);
      Object.keys(tabErrors).forEach(key => {
        result[key] = tabErrors[key];
      });
    });

    return result;
  }

  private buildErrorsForFields(form: FormGroup, fields: DynamicField[]): any {
    const result: any = {};
    (fields || []).forEach(field => {
      if (!field.control_name || !this.evaluateVisibleWhen(field.visible_when, form)) {
        return;
      }
      if (this.getDynamicFieldType(field) === 'array') {
        const array = form.get(field.control_name) as FormArray;
        if (array?.errors?.['uniqueParamName']) {
          result[`${field.control_name}_error`] = `${field.label || field.control_name}: param_name must be unique across all items.`;
        }
        result[field.control_name] = Array.isArray(array?.controls)
          ? array.controls.map(ctrl => this.buildErrorsForFields(ctrl as FormGroup, field.fields || []))
          : [];
        return;
      }

      if (this.getDynamicFieldType(field) === 'group') {
        const nestedGroup = form.get(field.control_name) as FormGroup;
        result[field.control_name] = nestedGroup
          ? this.buildErrorsForFields(nestedGroup, field.fields || [])
          : {};
        return;
      }
      const control = form.get(field.control_name);
      result[field.control_name] = this.getControlErrorMessage(control, field);
    });
    return result;
  }

  private getControlErrorMessage(control: AbstractControl | null, field: DynamicField): string {
    if (!control || !control.errors || !(control.touched || control.dirty)) {
      return '';
    }
    const messages = this.validationMessages[field.control_name] || this.getFieldValidationMessages(field);
    const errorKeys = Object.keys(control.errors);
    if (!errorKeys.length) {
      return '';
    }
    return messages[errorKeys[0]] || `${field.label || field.control_name} is invalid.`;
  }

  onDateChange(event: { value: Date | null }, field: any, form: AbstractControl): void {
    const date = event.value;
    if (!date) {
      form.get(field.control_name)?.setValue(null, { emitEvent: true });
      return;
    }

    if (field.type === 'date') {
      // Store as ISO date string e.g. "2025-06-04"
      const iso = date.toISOString().split('T')[0];
      form.get(field.control_name)?.setValue(iso, { emitEvent: true });
    } else {
      // Store as full ISO string e.g. "2025-06-04T14:30:00.000Z"
      form.get(field.control_name)?.setValue(date.toISOString(), { emitEvent: true });
    }
  }

  private markAllTouched(control: AbstractControl): void {
    if (control instanceof FormControl) {
      control.markAsTouched();
      control.updateValueAndValidity();
      return;
    }

    if (control instanceof FormGroup) {
      Object.values(control.controls).forEach(child => this.markAllTouched(child));
      return;
    }

    if (control instanceof FormArray) {
      control.controls.forEach(child => this.markAllTouched(child));
    }
  }

  getFieldMode(field: DynamicField, form: FormGroup): 'normal' | 'expression' {
    const key = this.getFieldStateKey(field, form);
    if (key in this.fieldModes) {
      return this.fieldModes[key];
    }
    // Default to normal. Only becomes expression if the raw value matches the token pattern.
    const raw = form.get(field.control_name)?.value;
    if (raw === null || raw === undefined || raw === '') {
      return 'normal';
    }
    return this.isExpressionValue(raw) ? 'expression' : 'normal';
  }

  setFieldMode(field: DynamicField, form: FormGroup, mode: 'normal' | 'expression'): void {
    const key = this.getFieldStateKey(field, form);
    const currentMode = this.getFieldMode(field, form);
    if (currentMode === mode) {
      return; // no-op, nothing to switch
    }
    const control = form.get(field.control_name);
    const currentVal = control?.value;
    const currentText = this.getDisplayText(currentVal);

    if (!this.fieldValues[key]) {
      this.fieldValues[key] = {};
    }
    // Preserve the native value for Value mode (number, boolean, object, etc.)
    // and the display text for Expr mode.
    this.fieldValues[key][currentMode] = currentMode === 'normal' ? currentVal : currentText;

    this.fieldModes[key] = mode;

    // Restore only the value previously entered in the destination mode.
    // Value and Expr are independent; an unvisited mode starts empty.
    const hasSavedValue = Object.prototype.hasOwnProperty.call(this.fieldValues[key], mode);
    const restoreValue = hasSavedValue
      ? this.fieldValues[key][mode]
      : '';
    this.fieldValues[key][mode] = restoreValue;
    control?.setValue(restoreValue);
    if (mode === 'normal' && restoreValue === 'AI INPUT') {
      control?.disable();
    } else if (currentMode === 'normal' && currentVal === 'AI INPUT' && !field.disabled) {
      control?.enable();
    }
    this.refreshFormErrors();
  }

  onNormalInput(event: Event, field: DynamicField, form: FormGroup): void {
    const input = event.target as HTMLInputElement;
    const text = input.value;
    const key = this.getFieldStateKey(field, form);

    form.get(field.control_name)?.setValue(text, { emitEvent: true });

    if (!this.fieldValues[key]) {
      this.fieldValues[key] = {};
    }

    // If what's typed/dropped into the normal field matches the token pattern,
    // auto-toggle over to expression mode.
    if (this.isExpressionValue(text)) {
      this.fieldModes[key] = 'expression';
      this.fieldValues[key].expression = text;
    } else {
      this.fieldValues[key].normal = text;
    }
  }

  onNumberDragOver(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  onNumberDrop(event: DragEvent, field: DynamicField, form: FormGroup): void {
    event.preventDefault();
    event.stopPropagation();

    const expression = event.dataTransfer?.getData('text/plain') || '';
    if (!expression) {
      return;
    }

    const key = this.getFieldStateKey(field, form);
    const control = form.get(field.control_name);
    if (!this.fieldValues[key]) {
      this.fieldValues[key] = {};
    }

    // Keep the native number intact for Value mode and bypass the browser's
    // type="number" sanitizer, which otherwise turns a dropped token into a
    // fragment such as ".e14" before Angular receives it.
    this.fieldValues[key].normal = control?.value;
    this.fieldValues[key].expression = expression;
    this.fieldModes[key] = 'expression';
    control?.setValue(expression, { emitEvent: true });
    this.refreshFormErrors();
  }

  onExprInput(event: Event, field: DynamicField, form: FormGroup): void {
    const input = event.target as HTMLInputElement;
    const val = input.value;
    form.get(field.control_name)?.setValue(val, { emitEvent: true });
    const key = this.getFieldStateKey(field, form);
    if (!this.fieldValues[key]) {
      this.fieldValues[key] = {};
    }
    this.fieldModes[key] = 'expression';
    this.fieldValues[key].expression = val;
  }

  getDisplayValue(field: DynamicField, form: FormGroup): string {
    const raw = form.get(field.control_name)?.value;
    return typeof raw === 'string' ? raw : JSON.stringify(raw ?? '');
  }

  private restoreFieldModes(form: FormGroup, fields: DynamicField[]): void {
    fields.forEach(field => {
      const type = this.getDynamicFieldType(field);
      if (type === 'array' && field.fields?.length) {
        const formArray = form.get(field.control_name) as FormArray;
        formArray?.controls.forEach(ctrl => {
          this.restoreFieldModes(ctrl as FormGroup, field.fields!);
        });
      }
      if (type === 'group' && field.fields?.length) {
        const nestedGroup = form.get(field.control_name) as FormGroup;
        if (nestedGroup) {
          this.restoreFieldModes(nestedGroup, field.fields);
        }
      }
      if (!['text', 'text_area', 'number', 'checkbox', 'radio', 'select', 'password', 'multiselect'].includes(type)) return;

      const key = this.getFieldStateKey(field, form);
      const raw = form.get(field.control_name)?.value;

      const isEmpty = raw === null || raw === undefined || raw === '';
      const val: string = isEmpty ? '' : this.getDisplayText(raw);
      const isExpression = !isEmpty && this.isExpressionValue(val);

      this.fieldModes[key] = isExpression ? 'expression' : 'normal';

      this.fieldValues[key] = isExpression
        ? { expression: val }
        : { normal: raw };
    });
  }

  private getFieldStateKey(field: DynamicField, form: FormGroup): string {
    if (!this.fieldFormIds.has(form)) {
      this.fieldFormIds.set(form, `form_${++this.nextFieldFormId}`);
    }
    return `${this.fieldFormIds.get(form)}.${field.control_name}`;
  }

  private isExpressionValue(value: any): boolean {
    const text = this.getDisplayText(value).trim();
    return !!text && /\{\{[^{}]+\}\}/.test(text);
  }

  private getDisplayText(value: any): string {
    if (value === null || value === undefined) {
      return '';
    }
    return typeof value === 'string' ? value : JSON.stringify(value);
  }

  /////////////////////////////////////////////////////////////// START CONDITION BUILDER ///////////////////////////////////////////////////////
  // Don't Add anything until you see End Condition builder comment

  getColClass(width: string) {
    switch (width) {
      case 'half':
        return 'col-md-6';
      case 'full':
        return 'col-md-12';
      case 'auto':
        return 'col-auto';
      default:
        return 'col-md-12';
    }
  }

  // component.ts — inside getConditionTree()
  getConditionTree(field: any): ConditionGroup {
    if (!field._conditionTree) {
      const savedValue = this.initialValues?.[field.control_name || field.key];
      if (savedValue && (savedValue.children?.length || savedValue.field !== undefined)) {
        field._conditionTree = this.parseConditionPayload(savedValue);
      } else {
        field._conditionTree = { type: 'group', condition: 'AND', children: [] };
        const minConditions = this.getMinConditions(field); // <-- fixed helper below
        for (let i = 0; i < minConditions; i++) {
          field._conditionTree.children.push(this.createRule());
        }
      }
    }
    if (field.condition_type === 'DYNAMIC') {
      const currentDependsOnValue = this.getDependsOnValue(field);
      const needsFetch = !field._dynamicOptionsLoading
        && field._dynamicOptionsLoadedFor !== currentDependsOnValue;
      if (needsFetch) {
        this.loadDynamicFieldOptions(field);
      }
    }
    return field._conditionTree;
  }

  private getMinConditions(field: any): number {
    return field?.min_conditions === undefined || field?.min_conditions === null
      ? 1
      : field.min_conditions;
  }

  private parseConditionPayload(node: any): ConditionRule | ConditionGroup {
    if (!node) {
      return { type: 'group', condition: 'AND', children: [] };
    }
    if (node.children) {
      return {
        type: 'group',
        condition: (node.logic || 'and').toUpperCase() as 'AND' | 'OR',
        children: (node.children || []).map((c: any) => this.parseConditionPayload(c))
      };
    }
    const value = node.value ?? '';
    const mode = this.isExpressionValue(value) ? 'expression' : 'normal';
    return {
      type: 'rule',
      field: node.field ?? '',
      // field_label: node.field_label ?? '',
      data_type: normalizeDataType(node.dataType || node.data_type),
      operator: (node.operator || 'EQUALS').toUpperCase(),
      value,
      ignoreCase: node.ignoreCase ?? false,
      _mode: mode,
      _normalValue: mode === 'normal' ? value : '',
      _expressionValue: mode === 'expression' ? String(value) : ''
    };
  }

  createRule(): ConditionRule {
    return {
      type: 'rule',
      field: '',
      // field_label: '',
      data_type: 'STRING',
      operator: 'EQUALS',
      value: '',
      ignoreCase: false,
      _mode: 'normal',
      _normalValue: '',
      _expressionValue: ''
    };
  }

  getFieldValidationMessage(key: 'field' | 'data_type' | 'operator' | 'value'): string {
    return CONDITION_VALIDATION_MESSAGES[key];
  }

  isRuleInvalid(rule: ConditionRule, sub: 'field' | 'data_type' | 'operator' | 'value'): boolean {
    switch (sub) {
      case 'field':
        return !rule.field;
      case 'data_type':
        return !rule.data_type;
      case 'operator':
        return !rule.operator;
      case 'value': {
        const kind = this.getValueInputKind(null, rule);
        return kind !== 'none' && (rule.value === '' || rule.value === null || rule.value === undefined);
      }
    }
  }

  private isDependencySatisfied(field: any): boolean {
    if (field?.condition_type !== 'DYNAMIC') return true;
    const dependsOn = field.form_api?.depends_on;
    if (!dependsOn) return true; // dynamic but no dependency configured
    const value = this.getDependsOnValue(field);
    return value !== undefined && value !== null && value !== '';
  }

  canAddSibling(group: ConditionGroup, field?: any): boolean {
    if (!this.isDependencySatisfied(field)) return false;
    return isGroupComplete(group);
  }

  getAddDisabledReason(group: ConditionGroup, field: any): string {
    if (!this.isDependencySatisfied(field)) {
      return `Select "${field?.form_api?.depends_on}" first`;
    }
    if (!isGroupComplete(group)) {
      return 'Fill all fields in existing rules first';
    }
    return '';
  }

  addRule(group: ConditionGroup) {
    if (!this.canAddSibling(group)) {
      return;
    }
    group.children.push(this.createRule());
  }

  addGroup(group: ConditionGroup) {
    if (!this.canAddSibling(group)) {
      return;
    }
    group.children.push({
      type: 'group',
      condition: 'AND',
      children: [this.createRule()]
    });
  }

  removeChild(parentGroup: ConditionGroup, index: number, field: any) {
    parentGroup.children.splice(index, 1);
  }

  private countRules(node: any): number {
    if (!node) return 0;
    if (node.type === 'rule') return 1;
    return (node.children || []).reduce((sum: number, c: any) => sum + this.countRules(c), 0);
  }

  isConditionFieldValid(field: any): boolean {
    const tree = this.getConditionTree(field);
    const min = this.getMinConditions(field);
    const ruleCount = this.countRules(tree);

    if (ruleCount === 0) {
      // nothing added — only a problem if a minimum is actually required
      return min <= 0 ? true : false;
    }

    // something was added — regardless of min_conditions, it must be complete
    if (ruleCount < min) {
      return false;
    }
    return isGroupComplete(tree);
  }

  private validateConditionFields(): boolean {
    let allValid = true;
    (this.dynamicSchema?.tabs || []).forEach(tab => {
      (tab.fields || []).forEach(field => {
        allValid = this.validateConditionFieldRecursive(field, this.nodeForm, this.formErrors) && allValid;
      });
    });
    return allValid;
  }

  private validateConditionFieldRecursive(field: any, form: FormGroup, errorsContainer: any): boolean {
    let valid = true;
    const key = field.control_name || field.key;

    // Conditional fields that are not rendered must not keep the node invalid.
    // In particular, a Loop in FOREACH mode hides the WHILE condition builder.
    if (!this.evaluateVisibleWhen(field.visible_when, form)) {
      if (errorsContainer && key) {
        delete errorsContainer[key];
      }
      return true;
    }

    if (field.type === 'condition') {
      valid = this.isConditionFieldValid(field);
      if (errorsContainer && key) {
        errorsContainer[key] = valid ? '' : this.getConditionValidationMessage(field);
      }
      return valid;
    }

    if (field.type === 'array' && field.fields?.length) {
      const array = this.getDynamicFormArray(form, key);
      // ensure the error container has one entry per row, array-shaped, matching ensureFieldValidationState's convention
      if (!Array.isArray(errorsContainer[key])) {
        errorsContainer[key] = [];
      }
      const rowCount = array?.length ?? array?.controls?.length ?? 0;
      for (let i = 0; i < rowCount; i++) {
        const rowGroup = array?.at ? array.at(i) : array?.controls?.[i];
        const rowFields: any[] = (rowGroup as any)?._rowFields || field.fields;
        if (!errorsContainer[key][i]) {
          errorsContainer[key][i] = {};
        }
        rowFields.forEach((childField: any) => {
          valid = this.validateConditionFieldRecursive(childField, rowGroup as FormGroup, errorsContainer[key][i]) && valid;
        });
      }
      return valid;
    }

    if (field.fields?.length && key) {
      const nestedForm = form.get(key) as FormGroup;
      if (!errorsContainer[key] || typeof errorsContainer[key] !== 'object') {
        errorsContainer[key] = {};
      }
      field.fields.forEach((childField: any) => {
        valid = this.validateConditionFieldRecursive(childField, nestedForm || form, errorsContainer[key]) && valid;
      });
      return valid;
    }

    return valid;
  }

  getConditionValidationMessage(field: any): string {
    const tree = this.getConditionTree(field);
    const min = this.getMinConditions(field);
    const ruleCount = this.countRules(tree);

    if (ruleCount === 0) {
      return min > 0 ? `At least ${min} rule${min > 1 ? 's are' : ' is'} required` : '';
    }
    if (ruleCount < min) {
      return `At least ${min} rule${min > 1 ? 's are' : ' is'} required`;
    }
    if (!isGroupComplete(tree)) {
      return 'Please fill all the fields'; // matches if-else's existing message
    }
    return '';
  }

  getSubFieldConfig(key: 'field' | 'data_type' | 'operator' | 'value') {
    return CONDITION_SUB_FIELDS_CONFIG[key];
  }

  getDataTypeOptions(): SelectOption[] {
    return DATA_TYPE_OPTIONS;
  }

  getOperatorOptions(field: any, rule: ConditionRule): SelectOption[] {
    return OPERATORS_BY_DATA_TYPE[rule.data_type] || [];
  }

  onDataTypeChange(field: any, rule: ConditionRule, value: string) {
    rule.data_type = normalizeDataType(value);
    rule.operator = getDefaultOperator(rule.data_type);
    this.resetConditionValue(rule);
    this.cdr.detectChanges();
  }

  onOperatorChange(rule: ConditionRule, value: string) {
    rule.operator = value;
    // clear value when the new operator needs none (e.g. IS_NULL, IS_TRUE)
    if (this.getValueInputKind(null, rule) === 'none') {
      this.resetConditionValue(rule);
    }
  }

  getConditionValueMode(rule: ConditionRule): 'normal' | 'expression' {
    if (rule._mode) return rule._mode;
    return this.isExpressionValue(rule.value) ? 'expression' : 'normal';
  }

  setConditionValueMode(rule: ConditionRule, mode: 'normal' | 'expression'): void {
    const currentMode = this.getConditionValueMode(rule);
    if (currentMode === mode) return;

    if (currentMode === 'normal') {
      rule._normalValue = rule.value;
    } else {
      rule._expressionValue = this.getDisplayText(rule.value);
    }

    rule._mode = mode;
    const hasSavedValue = Object.prototype.hasOwnProperty.call(
      rule,
      mode === 'normal' ? '_normalValue' : '_expressionValue'
    );
    const savedValue = mode === 'normal' ? rule._normalValue : rule._expressionValue;
    rule.value = hasSavedValue ? savedValue ?? '' : '';
  }

  setConditionValue(rule: ConditionRule, value: any): void {
    const mode = this.getConditionValueMode(rule);
    if (mode === 'normal' && this.isExpressionValue(value)) {
      rule._normalValue = rule.value;
      rule._expressionValue = this.getDisplayText(value);
      rule._mode = 'expression';
    } else if (mode === 'normal') {
      rule._normalValue = value;
    } else {
      rule._expressionValue = this.getDisplayText(value);
    }
    rule.value = value;
  }

  private resetConditionValue(rule: ConditionRule): void {
    rule.value = '';
    rule._mode = 'normal';
    rule._normalValue = '';
    rule._expressionValue = '';
  }

  private getDependsOnValue(field: any): any {
    const dependsOn = field.form_api?.depends_on;
    if (!dependsOn) return undefined;
    const context = this.nodeForm?.value || this.initialValues || {};
    return context[dependsOn];
  }

  /* ------------------------------------------------------------------ */
  /* DYNAMIC mode: fetch field metadata from form_api                    */
  /* ------------------------------------------------------------------ */
  // if you have a reactive FormGroup under a different name:
  private loadDynamicFieldOptions(field: any) {
    const api = field.form_api;
    if (!api?.endpoint) {
      field._dynamicOptions = [];
      return;
    }

    const dependsOnValue = this.getDependsOnValue(field);

    // Requested: if this field depends on another field and that field has no value yet, don't call the API at all.
    if (api.depends_on && (dependsOnValue === undefined || dependsOnValue === null || dependsOnValue === '')) {
      field._dynamicOptions = [];
      field._dynamicOptionsLoadedFor = undefined;
      field._dynamicOptionsLoading = false;
      return;
    }

    // Already loading, or already loaded for this exact dependency value — skip, don't refire.
    if (field._dynamicOptionsLoading) {
      return;
    }
    if (field._dynamicOptionsLoadedFor === dependsOnValue && field._dynamicOptions) {
      return;
    }

    const storeKey = field.key;
    this.dynamicOptionLoading[storeKey] = true;
    field._dynamicOptionsLoading = true;
    field._dynamicOptionsLoadedFor = dependsOnValue; // <-- stamp BEFORE the call, synchronously — this is the actual fix

    const context = this.nodeForm?.value || this.initialValues || {};
    const url = resolveEndpointTemplate(api.endpoint, context);

    this.http.get<DynamicFieldMeta[]>(url)
      .pipe(takeUntil(this.ngUnsubscribe))
      .subscribe({
        next: (res: any) => {
          const list: DynamicFieldMeta[] = Array.isArray(res) ? res : (res?.results || res?.data || []);
          const normalized = list.map(item => ({
            label: item.label,
            value: item.value,
            data_type: normalizeDataType(item.data_type),
            options: item.options || []
          }));

          this.conditionFieldMetaStore[storeKey] = normalized;
          field._dynamicOptions = normalized;
          this.hydrateFieldOptions(field._conditionTree, normalized);

          this.dynamicOptionLoading[storeKey] = false;
          field._dynamicOptionsLoading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.conditionFieldMetaStore[storeKey] = [];
          field._dynamicOptions = [];
          this.dynamicOptionLoading[storeKey] = false;
          field._dynamicOptionsLoading = false;
          this.cdr.detectChanges();
        }
      });
  }

  /** After dynamic field metadata loads, backfill _fieldOptions/_fieldHasOptions
  *  on any already-parsed rules (e.g. loaded from a saved condition tree) so
  *  their Value dropdowns can resolve the correct label. */
  private hydrateFieldOptions(node: any, metaList: DynamicFieldMeta[]) {
    if (!node) return;
    if (node.type === 'group') {
      (node.children || []).forEach((c: any) => this.hydrateFieldOptions(c, metaList));
      return;
    }
    // rule
    const meta = metaList.find(m => m.value === node.field);
    if (meta) {
      node._fieldHasOptions = !!(meta.options && meta.options.length);
      node._fieldOptions = meta.options || [];
      // if (!node.field_label) {
      //   node.field_label = meta.label; 
      // }
    }
  }

  /** Options for the Field dropdown in DYNAMIC mode */
  getDynamicFieldOptions(field: any): DynamicFieldMeta[] {
    return field._dynamicOptions || [];
  }

  isDynamicFieldLoading(field: any): boolean {
    return !!field._dynamicOptionsLoading;
  }

  private findDynamicFieldMeta(field: any, rule: ConditionRule): DynamicFieldMeta | undefined {
    return (field._dynamicOptions || []).find((o: DynamicFieldMeta) => o.value === rule.field);
  }

  /** Fired when the user picks a field from the DYNAMIC field dropdown */
  onConditionDynamicFieldChange(field: any, rule: ConditionRule, selectedValue: string) {
    rule.field = selectedValue;
    const meta = this.findDynamicFieldMeta(field, rule);

    if (!meta) {
      rule.data_type = 'STRING';
      rule._fieldHasOptions = false;
      rule._fieldOptions = [];
    } else {
      rule.data_type = meta.data_type as DataType;
      rule._fieldHasOptions = !!(meta.options && meta.options.length);
      rule._fieldOptions = meta.options || [];
    }

    rule.operator = getDefaultOperator(rule.data_type);
    this.resetConditionValue(rule);
    this.cdr.detectChanges();
  }

  /** Data Type select is locked whenever the chosen dynamic field ships its own option list */
  isDataTypeDisabled(field: any, rule: ConditionRule): boolean {
    return field.condition_type === 'DYNAMIC' && !!rule._fieldHasOptions;
  }

  /* ------------------------------------------------------------------ */
  /* Value control resolution                                            */
  /* ------------------------------------------------------------------ */
  /**
   * Returns 'dropdown' | 'text' | 'number' | 'datetime' | 'none'.
   * Dynamic fields with options always win as 'dropdown'; everything
   * else falls back to the data_type/operator lookup table.
   */
  getValueInputKind(field: any, rule: ConditionRule) {
    if (field?.condition_type === 'DYNAMIC' && rule._fieldHasOptions) {
      return 'dropdown';
    }
    return getValueInputKind(rule.data_type, rule.operator);
  }

  getValueOptions(field: any, rule: ConditionRule): SelectOption[] {
    return rule._fieldOptions || [];
  }

  getValuePlaceholder(kind: string) {
    return CONDITION_SUB_FIELDS_CONFIG.value.placeholders[kind] || CONDITION_SUB_FIELDS_CONFIG.value.placeholders.text;
  }

  // Generates a short random id like "6ranf", "vlqsv" etc.
  // private generateId(): string {
  //   return Math.random().toString(36).substring(2, 7);
  // }

  // Converts internal conditionTree (type/condition/data_type) 
  // into backend payload shape (logic/dataType, with ids)
  buildConditionPayload(node: any): any {
    if (!node) return null;

    if (node.type === 'group') {
      const children = (node.children || []).map((child: any) => this.buildConditionPayload(child)).filter((c: any) => c !== null);
      return {
        // id: this.generateId(),
        logic: (node.condition || 'AND').toUpperCase(),
        min_conditions: children.length,
        children: (node.children || [])
          .map((child: any) => this.buildConditionPayload(child))
          .filter((c: any) => c !== null)
      };
    }

    // rule
    return {
      // id: this.generateId(),
      field: node.field ?? '',
      // field_label: node.field_label ?? '',
      data_type: node.data_type ?? 'string',
      operator: node.operator ?? 'eq',
      value: node.value ?? ''
    };
  }
  /////////////////////////////////////////////////////////////// END CONDITION BUILDER ///////////////////////////////////////////////////////


  // ── Call this wherever you set nodeOutput ─────────────────
  // e.g. ngOnInit() { this.nodeOutput = this.MOCK_ARRAY; this.buildOutputViews(this.nodeOutput); }
  buildOutputViews(nodeOutput: any) {
    console.log(nodeOutput, "nodeoutput")
    const ro = nodeOutput && typeof nodeOutput === 'object' && 'raw_output' in nodeOutput ? nodeOutput.raw_output
      : nodeOutput && typeof nodeOutput === 'object' && 'output' in nodeOutput ? nodeOutput.output : nodeOutput;
    this.outputValue = ro;
    this.outputChartData = undefined;
    const nodeType = String(this.nodeData?.node_type ?? '').trim().toLowerCase();
    this.isChartOutputNode = nodeType === 'chart' || nodeType === 'chart task';
    if (this.isChartOutputNode) {
      let chartOutput = nodeOutput;
      // Live and saved executions can wrap the chart in multiple output objects.
      for (let i = 0; i < 5 && chartOutput != null; i++) {
        if (chartOutput?.chart_type) break;
        const next = chartOutput?.output ?? chartOutput?.raw_output ?? chartOutput;
        const parsed = this.workflowLogsService.getChartOutput(next);
        if (parsed === chartOutput) break;
        chartOutput = parsed;
      }
      const configuredChart = this.realTimeData?.config?.properties ?? this.nodeData?.config?.properties;
      const chartData = this.normalizeChartData(chartOutput) ?? this.normalizeChartData(configuredChart);
      if (chartData) {
        switch (chartData.chart_type) {
          case 'BAR':
            this.outputChartData = this.workflowLogsService.convertToBarChartData(chartData);
            break;
          case 'PIE':
            this.outputChartData = this.workflowLogsService.convertToPieChartData(chartData);
            break;
          case 'LINE':
            this.outputChartData = this.workflowLogsService.convertToLineChartData(chartData);
            break;
          case 'AREA':
            this.outputChartData = this.workflowLogsService.convertToAreaChartData(chartData);
            break;
        }
      }
    }
    if (this.outputChartData && this.outputView === 'table') {
      this.outputView = 'chart';
    } else if (!this.outputChartData && this.outputView === 'chart') {
      this.outputView = 'table';
    }
    this.outputError = nodeOutput?.error ?? this.realTimeData?.error ?? '';
    this.outputKind = ro == null || typeof ro === 'string' && !ro.trim() || typeof ro === 'object' && !Object.keys(ro).length
      ? 'empty' : typeof ro === 'string' ? 'text' : Array.isArray(ro) ? 'array' : typeof ro === 'object' ? 'object' : 'text';
    this.outputStringValue = this.outputKind === 'text' ? String(ro) : '';
    this.outputTableRows = Array.isArray(ro) ? ro : ro && typeof ro === 'object' ? [ro] : [];
    this.outputTableRows = this.outputTableRows.map(row => row && typeof row === 'object' && !Array.isArray(row) ? row : { value: row });
    this.outputTableCols = [...new Set<string>(this.outputTableRows.reduce<string[]>((cols, row) => cols.concat(Object.keys(row)), []))];
    if (nodeOutput && typeof nodeOutput === 'object') {
      this.outputTreeNodes = this.buildTree(nodeOutput, 'root');
    } else {
      this.outputTreeNodes = [];
    }
  }

  private normalizeChartData(data: any): any | null {
    const chartType = String(data?.chart_type || '').toUpperCase();
    if (!['BAR', 'PIE', 'LINE', 'AREA'].includes(chartType)) return null;

    const xValues = this.chartValues(data.x_values);
    const yValues = this.chartValues(data.y_values);
    if (!xValues?.length || !yValues?.length || xValues.length !== yValues.length) return null;

    return {
      ...data,
      chart_type: chartType,
      x_values: xValues,
      y_values: yValues.map(value => Number.isFinite(Number(value)) ? Number(value) : value)
    };
  }

  private chartValues(value: any): any[] | null {
    if (Array.isArray(value)) return value;
    if (typeof value !== 'string' || !value.trim() || value.includes('{{')) return null;

    const trimmed = value.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed.replace(/'/g, '"'));
        return Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    }
    return trimmed.split(',').map(item => item.trim()).filter(Boolean);
  }

  // ── isTriggerNode helper (deduplicates long *ngIf) ────────
  isTriggerNode(): boolean {
    const types = [
      'Manual Trigger', 'Schedule Trigger', 'Chat Trigger',
      'ITSM Event Trigger', 'Webhook Trigger', 'AIML Event Trigger'
    ];
    return types.includes(this.nodeData?.node_type);
  }

  // ── Tree ──────────────────────────────────────────────────
  buildTree(data: any, path: string): any[] {
    const entries: [string, any][] = Array.isArray(data)
      ? data.map((v, i) => [String(i), v])
      : Object.entries(data || {});

    return entries.map(([k, v]) => {
      // Auto-descend through singleton-array wrappers, e.g. [[['vmware']]]
      let val = v;
      let wraps = 0;
      while (Array.isArray(val) && val.length === 1 && this.getType(val[0]) !== 'object') {
        val = val[0];
        wraps++;
      }
      const type = this.getType(val);
      const displayKey = wraps > 0 ? `${k}${'[0]'.repeat(wraps)}` : k;

      return {
        key: displayKey,
        value: val,
        type,
        path: `${path}.${k}`,
        collapsed: false,
        children: (type === 'object' || type === 'array')
          ? this.buildTree(val, `${path}.${k}`)
          : null
      };
    });
  }

  toggleTreeNode(node: any) { node.collapsed = !node.collapsed; }

  onTreeDrop(event: CdkDragDrop<any[]>, list: any[]) {
    moveItemInArray(list, event.previousIndex, event.currentIndex);
  }

  typeLabelOf(node: any): string {
    if (node.type === 'array') return `array[${node.value?.length}]`;
    if (node.type === 'object') return `object{}`;
    return node.type;
  }

  // ── Shared ────────────────────────────────────────────────
  getType(v: any): string {
    if (v == null) return 'null';
    if (Array.isArray(v)) return 'array';
    return typeof v;
  }

  tableValue(value: any): string {
    if (typeof value === 'string') return value.trim() ? value : '';
    return value == null ? 'null' : typeof value === 'object' ? JSON.stringify(value) : this.previewValue(value);
  }

  tableColumnType(column: string): string {
    const types = [...new Set<string>(this.outputTableRows.map(row => row[column]).filter(value => value != null).map(value => this.getType(value)))];
    return types.length > 1 ? 'mixed' : types[0] || 'null';
  }

  get outputTabLabel(): string {
    return this.outputKind === 'empty' ? 'Output' : this.outputKind === 'text' ? 'Text' : 'Table';
  }

  get outputErrorText(): string {
    return typeof this.outputError === 'string' ? this.outputError : JSON.stringify(this.outputError, null, 2);
  }

  copyOutput(): void {
    this.copyText(this.outputView === 'table' ? this.outputValue : this.nodeOutput);
  }

  copyError(): void {
    this.copyText(this.outputError);
  }

  private copyText(value: any): void {
    const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).catch(() => this.fallbackCopy(text));
    else this.fallbackCopy(text);
  }

  private fallbackCopy(text: string): void {
    const textarea = document.createElement('textarea');
    textarea.value = text; textarea.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(textarea); textarea.select();
    try { document.execCommand('copy'); } catch { return; } finally { textarea.remove(); }
  }

  setChildFieldValue(child: any, value: any): void {
    child.field = value;
  }

  previewValue(v: any): string {
    const t = this.getType(v);
    if (t === 'null') return 'null';
    if (t === 'array') return `[${v.length} items]`;
    if (t === 'object') return `{${Object.keys(v).length} keys}`;
    if (t === 'string') return `"${v}"`;
    return String(v);
  }

  fullPreviewValue(v: any): string {
    if (v === null || v === undefined) return 'null';
    const t = this.getType(v);
    if (t === 'object') return JSON.stringify(v, null, 2);
    if (t === 'array') return JSON.stringify(v, null, 2);
    return String(v);
  }
}

export interface ConditionRule {
  type: 'rule';
  field: string;
  data_type: DataType;
  operator: string;
  value: any;
  ignoreCase?: boolean;
  _fieldHasOptions?: boolean;
  _fieldOptions?: SelectOption[];
  _mode?: 'normal' | 'expression';
  _normalValue?: any;
  _expressionValue?: string;
  // field_label: string;
}

export interface ConditionGroup {
  type: 'group';
  condition: 'AND' | 'OR';
  children: Array<ConditionRule | ConditionGroup>;
}
