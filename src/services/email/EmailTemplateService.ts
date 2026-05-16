import { WeeklyPulseModel } from '../../models/WeeklyPulse';

export class EmailTemplateService {
  /**
   * Generates a plain-text email body from the Weekly Pulse data
   */
  generateWeeklyPulseEmail(weeklyPulse: WeeklyPulseModel): string {
    const timestamp = new Date().toISOString();
    const week = weeklyPulse.formatWeekRange();
    
    // Using the same clean text formatting style as the Google Docs integration
    let content = `Weekly Pulse Report - ${week.toUpperCase()}\n`;
    content += `==================================================\n\n`;
    content += `Generated: ${timestamp}\n\n`;
    content += `--------------------------------------------------\n`;

    // Executive Summary
    content += `EXECUTIVE SUMMARY\n\n`;
    
    const themes = weeklyPulse.topThemes;
    const negativeThemes = themes.filter(t => t.sentiment === 'negative').length;
    const positiveThemes = themes.filter(t => t.sentiment === 'positive').length;
    
    content += `Theme Overview:\n`;
    content += `• Negative Themes: ${negativeThemes}\n`;
    content += `• Positive Themes: ${positiveThemes}\n\n`;
    
    const topIssues = themes.filter(t => t.sentiment === 'negative').slice(0, 3).map(t => t.name);
    if (topIssues.length > 0) {
      content += `Top Issues:\n`;
      topIssues.forEach((issue, index) => {
        content += `  ${index + 1}. ${issue}\n`;
      });
      content += `\n`;
    }

    const topPraises = themes.filter(t => t.sentiment === 'positive').slice(0, 3).map(t => t.name);
    if (topPraises.length > 0) {
      content += `Top Praises:\n`;
      topPraises.forEach((praise, index) => {
        content += `  ${index + 1}. ${praise}\n`;
      });
      content += `\n`;
    }

    content += `--------------------------------------------------\n`;

    // Action Items
    content += `ACTION ITEMS\n\n`;
    weeklyPulse.actionItems.forEach((item, index) => {
      content += `${index + 1}. ${item.description.split(':')[0] || 'Action Item'} [${item.priority.toUpperCase()}]\n`;
      const theme = themes.find(t => t.id === item.themeId)?.name || 'General';
      content += `   Theme: ${theme}\n`;
      content += `   Description: ${item.description}\n\n`;
    });

    content += `==================================================\n`;
    content += `END OF REPORT\n`;
    content += `==================================================\n`;

    return content;
  }
}
