import { v4 as uuidv4 } from 'uuid';
import { IDataStore } from '@/repositories';
import { CreateProjectInput, CreateProjectSchema, Milestone, Project } from '@/types';

export async function createProject(
  store: IDataStore,
  userId: string,
  input: CreateProjectInput
): Promise<Project> {
  const parsed = CreateProjectSchema.parse(input);
  const now = new Date().toISOString();
  return store.projects.upsert({
    id: uuidv4(),
    user_id: userId,
    title: parsed.title.trim(),
    description: parsed.description.trim(),
    status: 'active',
    deadline_date: parsed.deadline_date ?? null,
    progress_pct: 0,
    notes: parsed.notes.trim(),
    github_repo: parsed.github_repo ?? null,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });
}

export async function addMilestone(
  store: IDataStore,
  userId: string,
  projectId: string,
  title: string,
  dueDate: string | null = null
): Promise<Milestone> {
  const now = new Date().toISOString();
  const milestone = await store.milestones.upsert({
    id: uuidv4(),
    user_id: userId,
    project_id: projectId,
    title: title.trim(),
    due_date: dueDate,
    is_completed: false,
    completed_at: null,
    version: 1,
    deleted_at: null,
    created_at: now,
    updated_at: now,
  });
  await recomputeProjectProgress(store, userId, projectId);
  return milestone;
}

export async function toggleMilestone(
  store: IDataStore,
  userId: string,
  milestoneId: string
): Promise<Milestone> {
  const existing = await store.milestones.getById(userId, milestoneId);
  if (!existing) throw new Error('Milestone not found.');
  const now = new Date().toISOString();
  const nextCompleted = !existing.is_completed;
  const updated = await store.milestones.upsert({
    ...existing,
    is_completed: nextCompleted,
    completed_at: nextCompleted ? now : null,
    updated_at: now,
    version: existing.version + 1,
  });
  await recomputeProjectProgress(store, userId, existing.project_id);
  return updated;
}

export async function recomputeProjectProgress(
  store: IDataStore,
  userId: string,
  projectId: string
): Promise<number> {
  const project = await store.projects.getById(userId, projectId);
  if (!project) return 0;
  const milestones = (await store.milestones.listByUser(userId)).filter(
    (m) => m.project_id === projectId
  );
  const tasks = (await store.tasks.listByUser(userId)).filter((t) => t.project_id === projectId);
  const totalItems = milestones.length + tasks.length;
  if (totalItems === 0) return project.progress_pct;

  const doneItems =
    milestones.filter((m) => m.is_completed).length +
    tasks.filter((t) => t.status === 'completed').length;
  const pct = Math.round((doneItems / totalItems) * 100);

  await store.projects.upsert({
    ...project,
    progress_pct: pct,
    updated_at: new Date().toISOString(),
    version: project.version + 1,
  });
  return pct;
}
