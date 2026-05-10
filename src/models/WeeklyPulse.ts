import { WeeklyPulse, ActionItem } from '../types/index';
import { ThemeModel } from './Theme';

export class ActionItemModel implements ActionItem {
  id: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  themeId: string;
  status: 'pending' | 'in_progress' | 'completed';
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Partial<ActionItem>) {
    this.id = data.id || this.generateId();
    this.description = data.description || '';
    this.priority = data.priority || 'medium';
    this.themeId = data.themeId || '';
    this.status = data.status || 'pending';
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  private generateId(): string {
    return `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  static validate(actionItem: Partial<ActionItem>): string[] {
    const errors: string[] = [];

    if (!actionItem.description || actionItem.description.trim().length === 0) {
      errors.push('Action item description is required');
    }

    if (!actionItem.priority || !['high', 'medium', 'low'].includes(actionItem.priority)) {
      errors.push('Priority must be either "high", "medium", or "low"');
    }

    if (!actionItem.themeId || actionItem.themeId.trim().length === 0) {
      errors.push('Theme ID is required');
    }

    if (!actionItem.status || !['pending', 'in_progress', 'completed'].includes(actionItem.status)) {
      errors.push('Status must be either "pending", "in_progress", or "completed"');
    }

    return errors;
  }

  toJSON(): ActionItem {
    return {
      id: this.id,
      description: this.description,
      priority: this.priority,
      themeId: this.themeId,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  static fromJSON(json: ActionItem): ActionItemModel {
    return new ActionItemModel(json);
  }

  updateStatus(newStatus: 'pending' | 'in_progress' | 'completed'): void {
    this.status = newStatus;
    this.updatedAt = new Date();
  }

  updatePriority(newPriority: 'high' | 'medium' | 'low'): void {
    this.priority = newPriority;
    this.updatedAt = new Date();
  }
}

export class WeeklyPulseModel implements WeeklyPulse {
  id: string;
  week: Date;
  topThemes: ThemeModel[];
  userQuotes: string[];
  actionItems: ActionItemModel[];
  documentId?: string;
  emailId?: string;
  status: 'draft' | 'generated' | 'sent';
  createdAt: Date;
  updatedAt: Date;

  constructor(data: Partial<WeeklyPulse>) {
    this.id = data.id || this.generateId();
    this.week = data.week || this.getWeekStart(new Date());
    this.topThemes = (data.topThemes || []).map(theme => 
      theme instanceof ThemeModel ? theme : ThemeModel.fromJSON(theme)
    );
    this.userQuotes = data.userQuotes || [];
    this.actionItems = (data.actionItems || []).map(action => 
      action instanceof ActionItemModel ? action : ActionItemModel.fromJSON(action)
    );
    this.documentId = data.documentId;
    this.emailId = data.emailId;
    this.status = data.status || 'draft';
    this.createdAt = data.createdAt || new Date();
    this.updatedAt = data.updatedAt || new Date();
  }

  private generateId(): string {
    return `pulse_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getWeekStart(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.setDate(diff));
  }

  static validate(pulse: Partial<WeeklyPulse>): string[] {
    const errors: string[] = [];

    if (!pulse.week) {
      errors.push('Week date is required');
    }

    if (!Array.isArray(pulse.topThemes)) {
      errors.push('Top themes must be an array');
    }

    if (!Array.isArray(pulse.userQuotes)) {
      errors.push('User quotes must be an array');
    }

    if (!Array.isArray(pulse.actionItems)) {
      errors.push('Action items must be an array');
    }

    if (!pulse.status || !['draft', 'generated', 'sent'].includes(pulse.status)) {
      errors.push('Status must be either "draft", "generated", or "sent"');
    }

    return errors;
  }

  toJSON(): WeeklyPulse {
    return {
      id: this.id,
      week: this.week,
      topThemes: this.topThemes.map(theme => theme.toJSON()),
      userQuotes: this.userQuotes,
      actionItems: this.actionItems.map(action => action.toJSON()),
      documentId: this.documentId,
      emailId: this.emailId,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  static fromJSON(json: WeeklyPulse): WeeklyPulseModel {
    return new WeeklyPulseModel(json);
  }

  addTheme(theme: ThemeModel): void {
    if (!this.topThemes.find(t => t.id === theme.id)) {
      this.topThemes.push(theme);
      this.topThemes.sort((a, b) => b.priority - a.priority);
      this.updatedAt = new Date();
    }
  }

  removeTheme(themeId: string): void {
    this.topThemes = this.topThemes.filter(theme => theme.id !== themeId);
    this.updatedAt = new Date();
  }

  addUserQuote(quote: string): void {
    if (!this.userQuotes.includes(quote)) {
      this.userQuotes.push(quote);
      this.updatedAt = new Date();
    }
  }

  removeUserQuote(index: number): void {
    if (index >= 0 && index < this.userQuotes.length) {
      this.userQuotes.splice(index, 1);
      this.updatedAt = new Date();
    }
  }

  addActionItem(actionItem: ActionItemModel): void {
    if (!this.actionItems.find(a => a.id === actionItem.id)) {
      this.actionItems.push(actionItem);
      this.actionItems.sort((a, b) => {
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      });
      this.updatedAt = new Date();
    }
  }

  removeActionItem(actionItemId: string): void {
    this.actionItems = this.actionItems.filter(action => action.id !== actionItemId);
    this.updatedAt = new Date();
  }

  updateStatus(newStatus: 'draft' | 'generated' | 'sent'): void {
    this.status = newStatus;
    this.updatedAt = new Date();
  }

  setDocumentId(documentId: string): void {
    this.documentId = documentId;
    this.updatedAt = new Date();
  }

  setEmailId(emailId: string): void {
    this.emailId = emailId;
    this.updatedAt = new Date();
  }

  getWordCount(): number {
    const quotesWords = this.userQuotes.join(' ').split(/\s+/).length;
    const actionWords = this.actionItems.reduce((acc, action) => 
      acc + action.description.split(/\s+/).length, 0);
    return quotesWords + actionWords;
  }

  getThemeCount(): number {
    return this.topThemes.length;
  }

  getActionItemCount(): number {
    return this.actionItems.length;
  }

  getHighPriorityActionItems(): ActionItemModel[] {
    return this.actionItems.filter(action => action.priority === 'high');
  }

  getCompletedActionItems(): ActionItemModel[] {
    return this.actionItems.filter(action => action.status === 'completed');
  }

  isReadyForGeneration(): boolean {
    return this.topThemes.length >= 1 && 
           this.userQuotes.length >= 1 && 
           this.actionItems.length >= 1;
  }

  getWeekRange(): { start: Date; end: Date } {
    const start = this.getWeekStart(this.week);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start, end };
  }

  formatWeekRange(): string {
    const { start, end } = this.getWeekRange();
    const options: Intl.DateTimeFormatOptions = { 
      month: 'short', 
      day: 'numeric' 
    };
    return `${start.toLocaleDateString('en-US', options)} - ${end.toLocaleDateString('en-US', options)}`;
  }
}
