import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient();
export type AccountSession = typeof authClient.$Infer.Session;

export const workspaceNamespace = (userId: string) => `prostranstvo:node:${userId}`;
