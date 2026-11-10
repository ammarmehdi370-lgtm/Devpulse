import type { Page } from "@playwright/test";
import { loginAsDev } from "./auth";
import {
  createTestProject,
  openProjectInEditor,
  type SeedFile,
  type TestProject,
} from "./project";

export async function startEditor(
  page: Page,
  files?: SeedFile[],
  beforeOpen?: (project: TestProject) => Promise<void>,
  email?: string,
): Promise<TestProject> {
  const accessToken = await loginAsDev(page, email);
  const project = await createTestProject(page, files, accessToken);
  await openProjectInEditor(page, project, () => beforeOpen?.(project) ?? Promise.resolve());
  return project;
}