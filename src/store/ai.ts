import { GoogleGenerativeAI } from "@google/generative-ai";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// Helper function to perform real API key validation with Google
async function checkApiKey(provider: string, apiKey: string, modelName: string): Promise<boolean> {
  if (!apiKey || provider !== "google") {
    return false;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: modelName });
    await model.generateContent("Reply with OK.");
    return true;
  } catch (error) {
    // If the API call fails, it's likely due to an invalid key or a configuration issue on the Google Cloud project.
    console.error("Google API Key validation failed:", error);
    return false;
  }
}

interface AiState {
  provider: string;
  model: string;
  apiKey: string;
  remember: boolean;
  status: "idle" | "loading" | "valid" | "invalid";
  setProvider: (provider: string) => void;
  setModel: (model: string) => void;
  setApiKey: (apiKey: string) => void;
  setRemember: (remember: boolean) => void;
  validateApiKey: () => Promise<void>;
}

export const useAiStore = create<AiState>()(
  persist(
    (set, get) => ({
      provider: "google",
      model: "gemini-3.5-flash",
      apiKey: "",
      remember: true,
      status: "idle",

      setProvider: (provider) => set({ provider, status: "idle" }),
      setModel: (model) => set({ model, status: "idle" }),
      setApiKey: (apiKey) => set({ apiKey, status: "idle" }),
      setRemember: (remember) => {
        set({ remember });
        if (!remember) {
          localStorage.removeItem("ai-config-storage");
        }
      },

      validateApiKey: async () => {
        const { apiKey, model, provider } = get();
        set({ status: "loading" });
        const isValid = await checkApiKey(provider, apiKey, model);
        set({ status: isValid ? "valid" : "invalid" });
      },
    }),
    {
      name: "ai-config-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) =>
        state.remember
          ? {
              provider: state.provider,
              model: state.model,
              apiKey: state.apiKey,
              remember: state.remember,
            }
          : { remember: state.remember },
    }
  )
);
