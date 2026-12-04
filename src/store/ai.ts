import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

// Helper function to perform real API key validation via server-side AI proxy
async function checkApiKey(provider: string, apiKey: string, modelName: string): Promise<boolean> {
  if (provider !== "google") {
    return false;
  }

  try {
    const res = await fetch("/api/ai-proxy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        promptId: "validate_key",
        provider,
        apiKey,
        model: modelName,
      }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.valid);
  } catch (error) {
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
