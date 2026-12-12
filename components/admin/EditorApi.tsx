"use client";

import { createContext, useContext, type ReactNode } from "react";

/** Where the wedding editor uploads files and removes wishes. The admin is the default; the couple dashboard supplies its own. */
export type EditorApi = { images: string; audio: string; wish: (id: string) => string; templatesLocked: boolean };

const ADMIN: EditorApi = {
  images: "/api/admin/images",
  audio: "/api/admin/audio",
  wish: (id) => `/api/admin/wishes/${encodeURIComponent(id)}`,
  templatesLocked: false,
};

export const COUPLE_EDITOR_API: EditorApi = {
  images: "/api/couple/me/images",
  audio: "/api/couple/me/audio",
  wish: (id) => `/api/couple/me/wishes/${encodeURIComponent(id)}`,
  templatesLocked: true,
};

const EditorApiContext = createContext<EditorApi>(ADMIN);

export function EditorApiProvider({ value, children }: { value: EditorApi; children: ReactNode }) {
  return <EditorApiContext.Provider value={value}>{children}</EditorApiContext.Provider>;
}

export const useEditorApi = () => useContext(EditorApiContext);
