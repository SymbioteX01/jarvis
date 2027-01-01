import { describe, expect, it } from 'vitest';
import { addMilestone, createProject, toggleMilestone } from '@/domain';
import { MemoryDataStore } from '@/repositories';

const UID = '11111111-1111-4111-8111-111111111111';

describe('Project Engine', () => {
  it('creates a project with 0% initial progress', async () => { const s = new MemoryDataStore(); await s.init(); const p = await createProject(s, UID, { title: 'JARVIS' }); expect(p.progress_pct).toBe(0); });
  it('recomputes project progress when milestones are toggled', async () => { const s = new MemoryDataStore(); await s.init(); const p = await createProject(s, UID, { title: 'Portfolio' }); const m1 = await addMilestone(s, UID, p.id, 'Design'); await addMilestone(s, UID, p.id, 'Deploy'); await toggleMilestone(s, UID, m1.id); const updated = await s.projects.getById(UID, p.id); expect(updated?.progress_pct).toBe(50); });
});
