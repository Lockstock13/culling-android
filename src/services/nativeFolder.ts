import { Capacitor, registerPlugin } from '@capacitor/core';

type NativeFile = { name: string; data: string; mime?: string };
type NativeFileEntry = { name: string; uri: string; size?: number; mime?: string; lastModified?: number };

interface FolderAccessPlugin {
  pickFolder(): Promise<{ uri: string; name?: string }>;
  writeFiles(options: { uri: string; files: NativeFile[]; folderName?: string }): Promise<void>;
  listFiles(options: { uri: string }): Promise<{ files: NativeFileEntry[] }>;
  readFile(options: { uri: string }): Promise<{ data: string }>;
  readFileSlice(options: { uri: string; length: number }): Promise<{ data: string }>;
  shareFiles(options: { files: NativeFile[] }): Promise<void>;
  updateRating(options: { uri: string; rating: number }): Promise<void>;
}

const FolderAccess = registerPlugin<FolderAccessPlugin>('FolderAccess');

export const isNativeAndroid = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const pickNativeFolder = async () => {
  return FolderAccess.pickFolder();
};

export const writeNativeFiles = async (
  uri: string,
  files: NativeFile[],
  folderName?: string,
) => {
  return FolderAccess.writeFiles({ uri, files, folderName });
};

export const listNativeFiles = async (uri: string) => {
  const res = await FolderAccess.listFiles({ uri });
  return res.files || [];
};

export const readNativeFile = async (uri: string) => {
  const res = await FolderAccess.readFile({ uri });
  return res.data;
};

export const readNativeFileSlice = async (uri: string, length: number) => {
  const res = await FolderAccess.readFileSlice({ uri, length });
  return res.data;
};

export const shareNativeFiles = async (files: NativeFile[]) => {
  return FolderAccess.shareFiles({ files });
};

export const updateNativeRating = async (uri: string, rating: number) => {
  return FolderAccess.updateRating({ uri, rating });
};
