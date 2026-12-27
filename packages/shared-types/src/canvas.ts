export interface CanvasDocument {
  id: string;
  channelId: string | null;
  title: string;
  markdown: string;
  updatedAt: number;
  remoteSynced: boolean;
}
