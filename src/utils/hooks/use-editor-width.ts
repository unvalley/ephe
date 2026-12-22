import { LOCAL_STORAGE_KEYS } from "../constants";
import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";

export type EditorWidth = "normal" | "wide";

const editorWidthAtom = atomWithStorage<EditorWidth>(LOCAL_STORAGE_KEYS.EDITOR_WIDTH, "normal");

export const useEditorWidth = () => {
  const [editorWidth, setEditorWidth] = useAtom(editorWidthAtom);

  const toggleEditorWidth = () => {
    setEditorWidth((prev) => (prev === "normal" ? "wide" : "normal"));
  };

  const setNormalWidth = () => {
    setEditorWidth("normal");
  };

  const setWideWidth = () => {
    setEditorWidth("wide");
  };
  return {
    editorWidth,
    toggleEditorWidth,
    isWideMode: editorWidth === "wide",
    setNormalWidth,
    setWideWidth,
  };
};
