import { describe, expect, it } from 'vitest';
import { countMarkdownTasks } from '../src/lib/kanban-tasks';

describe('countMarkdownTasks', () => {
  it('returns zero counts for empty or non-task descriptions', () => {
    expect(countMarkdownTasks('')).toEqual({ done: 0, total: 0 });
    expect(countMarkdownTasks('Just a short note\n\n- Plain bullet')).toEqual({ done: 0, total: 0 });
  });

  it('counts completed and open Markdown tasks across list styles', () => {
    const content = [
      '# Checklist',
      '- [x] Design tokens',
      '- [ ] Responsive QA',
      '* [X] Keyboard navigation',
      '+ [ ] Polish drag line',
      '1. [x] Run checks',
      '  - [ ] Nested follow-up',
      '> - [x] Quoted task',
    ].join('\n');

    expect(countMarkdownTasks(content)).toEqual({ done: 4, total: 7 });
  });

  it('ignores task syntax inside fenced code blocks', () => {
    const content = [
      '- [x] Real task',
      '```markdown',
      '- [ ] Ignored in backtick fence',
      '- [x] Also ignored',
      '```',
      '~~~',
      '- [ ] Ignored in tilde fence',
      '~~~',
      '- [ ] Second real task',
    ].join('\n');

    expect(countMarkdownTasks(content)).toEqual({ done: 1, total: 2 });
  });
});
