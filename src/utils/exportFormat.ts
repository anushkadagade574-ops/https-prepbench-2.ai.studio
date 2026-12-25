import type { EmailOptions, QuestionSet } from '../types';

export function formatSetAsMarkdown(set: QuestionSet, options: EmailOptions): string {
  const lines: string[] = [];
  const created = new Date(set.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  lines.push(`# ${set.topic} — Technical Interview Prep`);
  lines.push('');
  lines.push(`${set.level} · ${set.focus} · ${set.questions.length} questions · ${created}`);
  lines.push('');
  if (set.summary) {
    lines.push(set.summary);
    lines.push('');
  }
  lines.push('---');
  lines.push('');

  for (const q of set.questions) {
    lines.push(`## Q${q.number}. ${q.question}`);
    lines.push(`*${q.category} · ${q.difficulty} · ~${q.estimatedMinutes} min*`);
    lines.push('');

    if (q.codeSnippet) {
      lines.push('```');
      lines.push(q.codeSnippet);
      lines.push('```');
      lines.push('');
    }

    if (options.includeKeyPoints && q.keyPoints.length > 0) {
      lines.push('**Key Points to Cover:**');
      for (const point of q.keyPoints) {
        lines.push(`- ${point}`);
      }
      lines.push('');
    }

    if (options.includeAnswers) {
      lines.push('**Model Answer:**');
      lines.push(q.modelAnswer);
      lines.push('');
    }

    if (options.includeFollowUps && q.followUp) {
      lines.push(`**Follow-Up Probe:** ${q.followUp}`);
      lines.push('');
    }

    if (options.includePracticeWork && q.userAnswer && q.userAnswer.trim()) {
      lines.push('**Your Practice Answer:**');
      lines.push(q.userAnswer.trim());
      lines.push('');
      if (q.evaluation) {
        lines.push(`**Review (${q.evaluation.rating}):** ${q.evaluation.summary}`);
        lines.push('');
      }
    }

    lines.push('---');
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function formatSetAsPlainText(set: QuestionSet, options: EmailOptions): string {
  const lines: string[] = [];
  lines.push(`${set.topic} — Technical Interview Prep`);
  lines.push(`${set.level} | ${set.focus} | ${set.questions.length} questions`);
  lines.push('');
  if (set.summary) {
    lines.push(set.summary);
    lines.push('');
  }
  lines.push('----------------------------------------');
  lines.push('');

  for (const q of set.questions) {
    lines.push(`Q${q.number}. ${q.question}`);
    lines.push(`[${q.category} | ${q.difficulty} | ~${q.estimatedMinutes} min]`);
    if (q.codeSnippet) {
      lines.push('');
      lines.push(q.codeSnippet);
    }
    if (options.includeKeyPoints && q.keyPoints.length > 0) {
      lines.push('');
      lines.push('Key Points:');
      for (const pt of q.keyPoints) {
        lines.push(`  - ${pt}`);
      }
    }
    if (options.includeAnswers) {
      lines.push('');
      lines.push('Model Answer:');
      lines.push(q.modelAnswer);
    }
    if (options.includeFollowUps && q.followUp) {
      lines.push('');
      lines.push(`Follow-Up Probe: ${q.followUp}`);
    }
    if (options.includePracticeWork && q.userAnswer && q.userAnswer.trim()) {
      lines.push('');
      lines.push('Your Practice Answer:');
      lines.push(q.userAnswer.trim());
      if (q.evaluation) {
        lines.push(`Review (${q.evaluation.rating}): ${q.evaluation.summary}`);
      }
    }
    lines.push('');
    lines.push('----------------------------------------');
    lines.push('');
  }

  return lines.join('\n').trim();
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function slugifyTopic(topic: string): string {
  return (
    topic
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'interview-prep'
  );
}
