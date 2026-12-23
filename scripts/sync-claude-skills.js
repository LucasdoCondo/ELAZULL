/**
 * Script to sync Claude Code skills from external repository
 * Converts Claude Code skills to DeepSeek Harness format
 *
 * Usage: node scripts/sync-claude-skills.js
 */

import { writeFile, mkdir, readdir } from 'fs/promises';
import { join } from 'path';
import https from 'https';

// Configuration
const REPO_URL = 'https://api.github.com/repos/Michae2xl/claude-skills-michael/contents/skills';
const LOCAL_DIR = './docs/skills';
const RELEVANT_SKILLS = [
  'api-design',
  'architectural-decision-records',
  'backend-patterns',
  'codebase-onboarding',
  'eslint',
  'fastify',
  'git',
  'graphql',
  'json-schema',
  'nodejs',
  'postgres-patterns',
  'react-patterns',
  'typescript',
  'vite',
  'zod',
];

// Simple HTTP GET helper
function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url,
        {
          headers: { 'User-Agent': 'DSH-Skills-Sync' },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            if (res.statusCode === 200) resolve(JSON.parse(data));
            else reject(new Error(`HTTP ${res.statusCode}: ${data}`));
          });
        },
      )
      .on('error', reject);
  });
}

// Download file content
function downloadFile(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'User-Agent': 'DSH-Skills-Sync' } }, (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          if (res.statusCode === 200) resolve(data);
          else reject(new Error(`Download failed: ${res.statusCode}`));
        });
      })
      .on('error', reject);
  });
}

// Convert Claude Code skill to DSH format
async function convertSkill(skillName, skillContent) {
  const dshFormat = `# Skill: ${skillName}
# Source: Claude Code Skills (https://github.com/Michae2xl/claude-skills-michael)
# Adapted for DeepSeek Harness

## Purpose

${skillContent.split('## When to Activate')[0]?.split('# ')[2]?.trim() || 'A programming skill for software development.'}

## Activation Conditions

Use this skill when:
- Working with ${skillName.replace(/-/g, ' ')} in code
- Needing best practices for this technology
- Building or maintaining related infrastructure

## Key Patterns and Practices

${
  skillContent
    .split('## Resource Design')[0]
    ?.split('## ')
    .slice(1)
    .map((p) => {
      const [heading, ...content] = p.split('\n');
      return `### ${heading.trim()}

${content.join('\n').trim()}`;
    })
    .join('\n\n') || 'See source documentation for details.'
}

## Common Mistakes to Avoid

- Do not skip validation
- Follow established patterns
- Consider performance implications

## Related Skills

- \`typescript\` - Type safety
- \`nodejs\` - Runtime environment
- \`eslint\` - Code quality

---
*This skill was adapted from Claude Code Skills by Michael (@Michae2xl).*
`;
  return dshFormat;
}

async function main() {
  console.log('Syncing Claude Code skills to DeepSeek Harness format...\n');

  try {
    // Create output directory
    await mkdir(LOCAL_DIR, { recursive: true });
    console.log(`✓ Created directory: ${LOCAL_DIR}`);

    // Fetch skills list
    const skills = await fetchUrl(REPO_URL);
    console.log(`✓ Found ${skills.length} skills in repository\n`);

    // Filter relevant skills
    const relevantSkils = skills.filter((s) => RELEVANT_SKILLS.some((r) => r === s.name));

    for (const skill of relevantSkils) {
      try {
        // Fetch SKILL.md content
        const skillContent = await fetchFileContent(skill.name);
        if (!skillContent) continue;

        // Convert to DSH format
        const dshContent = await convertSkill(skill.name, skillContent);

        // Write to local file
        const outputPath = join(LOCAL_DIR, `${skill.name}.md`);
        await writeFile(outputPath, dshContent);

        console.log(`✓ Synced: ${skill.name}`);
      } catch (e) {
        console.error(`✗ Failed: ${skill.name} - ${e.message}`);
      }
    }

    console.log('\n✓ Skill sync complete!');
    console.log(`\nSkills written to: ${LOCAL_DIR}`);
  } catch (error) {
    console.error('Error syncing skills:', error.message);
    process.exit(1);
  }
}

async function fetchFileContent(skillName) {
  const url = `https://raw.githubusercontent.com/Michae2xl/claude-skills-michael/main/skills/${skillName}/SKILL.md`;
  try {
    return await downloadFile(url);
  } catch {
    return null;
  }
}

main();
