import React, {useState} from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Alert,
} from "react-native";
import {KeyIcon} from "./icons/KeyIcon";

interface ApiKeyPromptProps {
  onApiKeySet: (apiKey: string) => void;
}

export const ApiKeyPrompt: React.FC<ApiKeyPromptProps> = ({onApiKeySet}) => {
  const [inputApiKey, setInputApiKey] = useState("");
  const handleGetKey = () => {
    Linking.openURL("https://aistudio.google.com/app/apikey");
  };

  const handleSetApiKey = () => {
    if (!inputApiKey.trim()) {
      Alert.alert("Error", "Please enter a valid API key");
      return;
    }

    if (inputApiKey.length < 10) {
      Alert.alert(
        "Error",
        "API key seems too short. Please check and try again."
      );
      return;
    }

    onApiKeySet(inputApiKey.trim());
  };

  return (
    <View style={styles.container}>
      <KeyIcon size={64} color="#38bdf8" />
      <Text style={styles.title}>API Key Required</Text>
      <Text style={styles.description}>
        This application requires a Google Gemini API key to function. Enter
        your API key below or get one from Google AI Studio.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Enter your Gemini API key"
        placeholderTextColor="#64748b"
        value={inputApiKey}
        onChangeText={setInputApiKey}
        secureTextEntry={true}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <TouchableOpacity
        style={[styles.button, styles.setKeyButton]}
        onPress={handleSetApiKey}
        disabled={!inputApiKey.trim()}
      >
        <Text style={styles.buttonText}>Set API Key</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.button} onPress={handleGetKey}>
        <Text style={styles.buttonText}>Get an API Key</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1e293b",
    padding: 32,
    borderRadius: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#ffffff",
    marginTop: 24,
    marginBottom: 8,
  },
  description: {
    fontSize: 16,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 24,
  },
  code: {
    fontFamily: "monospace",
    backgroundColor: "#334155",
    color: "#7dd3fc",
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 4,
  },
  input: {
    width: "100%",
    backgroundColor: "#334155",
    color: "#ffffff",
    padding: 16,
    borderRadius: 8,
    fontSize: 16,
    marginTop: 24,
    borderWidth: 1,
    borderColor: "#475569",
  },
  button: {
    marginTop: 16,
    backgroundColor: "#0ea5e9",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 9999,
    minWidth: 150,
  },
  setKeyButton: {
    backgroundColor: "#059669",
    marginTop: 24,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
});
