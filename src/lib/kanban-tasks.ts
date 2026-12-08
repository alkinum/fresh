const fencePattern = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const taskLinePattern = /^(?:\s*>\s*)*\s*(?:[-+*]|\d+[.)])\s+\[([ xX])\](?=\s)/;

export interface TaskSummary {
  done: number;
  total: number;
}

export function countMarkdownTasks(content: string): TaskSummary {
  if (!content) return { done: 0, total: 0 };

  let done = 0;
  let total = 0;
  let fence: { marker: '`' | '~'; length: number } | null = null;

  for (const line of content.split('\n')) {
    const fenceMatch = line.match(fencePattern);
    if (fence) {
      if (
        fenceMatch &&
        fenceMatch[1][0] === fence.marker &&
        fenceMatch[1].length >= fence.length &&
        fenceMatch[2].trim() === ''
      ) {
        fence = null;
      }
      continue;
    }
    if (fenceMatch) {
      fence = { marker: fenceMatch[1][0] as '`' | '~', length: fenceMatch[1].length };
      continue;
    }

    const taskMatch = line.match(taskLinePattern);
    if (taskMatch) {
      total += 1;
      if (taskMatch[1].toLowerCase() === 'x') done += 1;
    }
  }

  return { done, total };
}
