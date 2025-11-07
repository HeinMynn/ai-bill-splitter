import React, {useState, useRef, useEffect} from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import {Audio} from "expo-av";
import * as Speech from "expo-speech";
import {ChatMessage, ReceiptData} from "../types";
import {PaperAirplaneIcon} from "./icons/PaperAirplaneIcon";
import {MicrophoneIcon} from "./icons/MicrophoneIcon";

interface ChatPaneProps {
  onSendMessage: (message: string) => void;
  chatHistory: ChatMessage[];
  isLoading: boolean;
  isDisabled: boolean;
  receiptData?: ReceiptData | null;
  messageCount: number;
  maxMessages: number;
  numberOfPersons?: number;
  onChangePersons?: () => void;
  pendingPersonsChange?: number | null;
}

const generateSuggestedPrompts = (
  receiptData: ReceiptData | null,
  numberOfPersons?: number
): string[] => {
  if (!receiptData || !receiptData.items || receiptData.items.length === 0) {
    const persons = numberOfPersons || 2;
    return [
      `Split equally between ${persons} ${persons === 1 ? "person" : "people"}`,
    ];
  }

  const suggestions: string[] = [];
  const items = receiptData.items;
  const persons = numberOfPersons || 2;

  // Add equal split suggestion based on the actual number of people
  suggestions.push(
    `Split equally between ${persons} ${persons === 1 ? "person" : "people"}`
  );

  // Get actual item names for specific suggestions
  const foodCategories = new Map<string, string[]>();

  items.forEach((item) => {
    const name = item.name.toLowerCase();
    const originalName = item.name;

    // Categorize items by type
    if (name.includes("burger") || name.includes("sandwich")) {
      if (!foodCategories.has("mains")) foodCategories.set("mains", []);
      foodCategories.get("mains")!.push(originalName);
    } else if (name.includes("pizza") || name.includes("pie")) {
      if (!foodCategories.has("shareable")) foodCategories.set("shareable", []);
      foodCategories.get("shareable")!.push(originalName);
    } else if (name.includes("salad")) {
      if (!foodCategories.has("mains")) foodCategories.set("mains", []);
      foodCategories.get("mains")!.push(originalName);
    } else if (
      name.includes("fries") ||
      name.includes("fry") ||
      name.includes("side")
    ) {
      if (!foodCategories.has("sides")) foodCategories.set("sides", []);
      foodCategories.get("sides")!.push(originalName);
    } else if (
      name.includes("drink") ||
      name.includes("soda") ||
      name.includes("beer") ||
      name.includes("wine") ||
      name.includes("cocktail") ||
      name.includes("juice")
    ) {
      if (!foodCategories.has("drinks")) foodCategories.set("drinks", []);
      foodCategories.get("drinks")!.push(originalName);
    } else if (
      name.includes("appetizer") ||
      name.includes("starter") ||
      name.includes("wings") ||
      name.includes("nachos") ||
      name.includes("dip") ||
      name.includes("chips")
    ) {
      if (!foodCategories.has("appetizers"))
        foodCategories.set("appetizers", []);
      foodCategories.get("appetizers")!.push(originalName);
    } else if (
      name.includes("dessert") ||
      name.includes("cake") ||
      name.includes("ice cream") ||
      name.includes("cookie")
    ) {
      if (!foodCategories.has("desserts")) foodCategories.set("desserts", []);
      foodCategories.get("desserts")!.push(originalName);
    }
  });

  // Generate specific suggestions based on actual items
  if (foodCategories.has("mains") && foodCategories.get("mains")!.length > 0) {
    const mainItem = foodCategories.get("mains")![0];
    suggestions.push(`Alice had the ${mainItem}`);
  }

  if (
    foodCategories.has("shareable") &&
    foodCategories.get("shareable")!.length > 0
  ) {
    const shareableItem = foodCategories.get("shareable")![0];
    suggestions.push(`Everyone split the ${shareableItem}`);
  }

  if (
    foodCategories.has("appetizers") &&
    foodCategories.get("appetizers")!.length > 0
  ) {
    suggestions.push("Everyone split the appetizers");
  }

  if (
    foodCategories.has("drinks") &&
    foodCategories.get("drinks")!.length > 0
  ) {
    suggestions.push("Everyone split the drinks");
  }

  if (foodCategories.has("sides") && foodCategories.get("sides")!.length > 0) {
    suggestions.push("Everyone split the sides");
  }

  // Add suggestions for expensive items (over $15)
  const expensiveItems = items.filter((item) => item.price > 15);
  if (expensiveItems.length > 0) {
    const expensiveItem = expensiveItems[0];
    suggestions.push(`Alex had the ${expensiveItem.name}`);
  }

  // Add complex splitting suggestion for multiple items
  if (items.length >= 3) {
    if (
      foodCategories.has("mains") &&
      (foodCategories.has("sides") || foodCategories.has("appetizers"))
    ) {
      suggestions.push("Alice and Bob split mains, everyone split sides");
    }
  }

  // Remove duplicates and limit to 5 suggestions
  return Array.from(new Set(suggestions)).slice(0, 5);
};

const ChatMessageDisplay: React.FC<{message: ChatMessage}> = ({message}) => {
  const isUser = message.sender === "user";
  const isBot = message.sender === "bot";
  const isSystem = message.sender === "system";

  // FIX: Consolidate conditional styling to resolve TypeScript type inference error.
  const containerStyle = [
    styles.messageBase,
    isUser
      ? styles.userMessage
      : isBot
      ? styles.botMessage
      : styles.systemMessage,
    {
      alignSelf: isUser
        ? ("flex-end" as const)
        : isSystem
        ? ("center" as const)
        : ("flex-start" as const),
    },
  ];

  return (
    <View style={containerStyle}>
      <Text
        style={
          isUser
            ? styles.userMessageText
            : isBot
            ? styles.botMessageText
            : styles.systemMessageText
        }
      >
        {message.text}
      </Text>
    </View>
  );
};

const TypingIndicator = () => (
  <View
    style={[styles.messageBase, styles.botMessage, {alignSelf: "flex-start"}]}
  >
    <ActivityIndicator size="small" color="#cbd5e1" />
  </View>
);

export const ChatPane: React.FC<ChatPaneProps> = ({
  onSendMessage,
  chatHistory,
  isLoading,
  isDisabled,
  receiptData,
  messageCount,
  maxMessages,
  numberOfPersons,
  onChangePersons,
  pendingPersonsChange,
}) => {
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [speechRecognition, setSpeechRecognition] = useState<any>(null);
  const [isSpeechAvailable, setIsSpeechAvailable] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const flatListRef = useRef<FlatList>(null);

  // Initialize speech recognition
  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = "en-US";

        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setInput(transcript);
          setIsRecording(false);

          // Auto-send the transcribed message if it's not empty
          if (transcript.trim()) {
            setTimeout(() => {
              onSendMessage(transcript.trim());
              setInput("");
            }, 500); // Small delay to show the transcript briefly
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          setIsRecording(false);
          Alert.alert(
            "Voice Recognition Error",
            "Could not recognize speech. Please try again."
          );
        };

        recognition.onend = () => {
          setIsRecording(false);
        };

        setSpeechRecognition(recognition);
        setIsSpeechAvailable(true);
      } else {
        setIsSpeechAvailable(false);
      }
    } else {
      // Mobile platforms - use expo-av for recording
      requestPermissions();
    }
  }, []);

  const requestPermissions = async () => {
    try {
      const {status} = await Audio.requestPermissionsAsync();
      if (status === "granted") {
        setIsSpeechAvailable(true);
      } else {
        Alert.alert(
          "Permission required",
          "Please allow microphone access to use voice input"
        );
        setIsSpeechAvailable(false);
      }
    } catch (error) {
      console.error("Error requesting permissions:", error);
      setIsSpeechAvailable(false);
    }
  };

  const startRecording = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const {recording} = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecording(recording);
      setIsRecording(true);
    } catch (error) {
      console.error("Failed to start recording:", error);
      Alert.alert(
        "Recording Error",
        "Could not start recording. Please try again."
      );
      setIsRecording(false);
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    try {
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });

      const uri = recording.getURI();
      setRecording(null);
      setIsRecording(false);

      if (uri) {
        // For now, we'll just show a message that we got audio
        // In a real app, you'd send this to a speech-to-text service
        Alert.alert(
          "Audio Recorded",
          "Audio recorded successfully. Speech-to-text conversion would happen here.",
          [
            {
              text: "OK",
              onPress: () => {
                // For demo purposes, add a placeholder message
                setInput("Audio message transcribed");
              },
            },
          ]
        );
      }
    } catch (error) {
      console.error("Failed to stop recording:", error);
      Alert.alert("Recording Error", "Could not process recording.");
      setIsRecording(false);
    }
  };

  const handleVoiceInput = async () => {
    if (!isSpeechAvailable) {
      Alert.alert(
        "Voice Input Unavailable",
        Platform.OS === "web"
          ? "Voice input requires a modern browser with microphone permissions. Please check your browser settings."
          : "Voice input is not supported on this device. Please use the text input instead."
      );
      return;
    }

    if (Platform.OS === "web") {
      // Web platform - use Web Speech API
      if (!speechRecognition) return;

      if (isRecording) {
        speechRecognition.stop();
        setIsRecording(false);
      } else {
        try {
          setIsRecording(true);
          speechRecognition.start();
        } catch (error) {
          console.error("Error starting speech recognition:", error);
          setIsRecording(false);
          Alert.alert(
            "Voice Input Error",
            "Could not start voice input. Please try again."
          );
        }
      }
    } else {
      // Mobile platform - use expo-av for recording
      if (isRecording) {
        await stopRecording();
      } else {
        await startRecording();
      }
    }
  };

  const handleSubmit = () => {
    if (input.trim() && !isLoading && !isDisabled) {
      onSendMessage(input);
      setInput("");
    }
  };
  const renderItem = ({item}: {item: ChatMessage}) => (
    <ChatMessageDisplay message={item} />
  );

  return (
    <KeyboardAvoidingView
      style={{flex: 1}}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
    >
      <View style={styles.paneContainer}>
        <View style={styles.header}>
          <Text style={styles.headerText}>Smart Split</Text>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.personsButton}
              onPress={onChangePersons}
              disabled={isDisabled}
            >
              <Text style={styles.personsButtonText}>
                {numberOfPersons || "?"}{" "}
                {numberOfPersons === 1 ? "person" : "people"}
              </Text>
            </TouchableOpacity>
            <View style={styles.messageCounter}>
              <Text
                style={[
                  styles.messageCountText,
                  messageCount >= maxMessages * 0.8 &&
                    styles.messageCountWarning,
                  messageCount >= maxMessages && styles.messageCountLimit,
                ]}
              >
                {messageCount}/{maxMessages}
              </Text>
            </View>
          </View>
        </View>
        <FlatList
          ref={flatListRef}
          data={chatHistory}
          renderItem={renderItem}
          keyExtractor={(_, index) => index.toString()}
          style={styles.chatList}
          contentContainerStyle={styles.chatListContent}
          ListFooterComponent={
            isLoading && chatHistory.length > 0 ? <TypingIndicator /> : null
          }
        />

        {/* Confirmation Buttons for Pending Persons Change */}
        {pendingPersonsChange && (
          <View style={styles.confirmationContainer}>
            <Text style={styles.confirmationTitle}>
              Confirm change to {pendingPersonsChange}{" "}
              {pendingPersonsChange === 1 ? "person" : "people"}:
            </Text>
            <View style={styles.confirmationButtons}>
              <TouchableOpacity
                style={[styles.suggestedPrompt, styles.confirmButton]}
                onPress={() => {
                  onSendMessage("yes");
                }}
                disabled={isLoading}
              >
                <Text
                  style={[styles.suggestedPromptText, styles.confirmButtonText]}
                >
                  ✓ Yes, Change
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.suggestedPrompt, styles.cancelButton]}
                onPress={() => {
                  onSendMessage("no");
                }}
                disabled={isLoading}
              >
                <Text
                  style={[styles.suggestedPromptText, styles.cancelButtonText]}
                >
                  ✗ No, Keep Current
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Suggested Prompts */}
        {!isDisabled && chatHistory.length <= 1 && !pendingPersonsChange && (
          <View style={styles.suggestedPromptsContainer}>
            <Text style={styles.suggestedPromptsTitle}>Quick suggestions:</Text>
            <View style={styles.suggestedPrompts}>
              {generateSuggestedPrompts(receiptData, numberOfPersons).map(
                (prompt, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.suggestedPrompt}
                    onPress={() => {
                      setInput(prompt);
                    }}
                    disabled={isLoading}
                  >
                    <Text style={styles.suggestedPromptText}>{prompt}</Text>
                  </TouchableOpacity>
                )
              )}
            </View>
          </View>
        )}

        <View style={styles.bottomContainer}>
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              value={input}
              onChangeText={setInput}
              placeholder={
                isDisabled
                  ? "Upload a receipt first"
                  : isRecording
                  ? "Listening... Speak now"
                  : isSpeechAvailable
                  ? "Type or tap mic to speak"
                  : "Type your message here"
              }
              placeholderTextColor="#94a3b8"
              editable={!isLoading && !isDisabled && !isRecording}
            />
            {isSpeechAvailable && (
              <TouchableOpacity
                style={[
                  styles.micButton,
                  isRecording && styles.micButtonActive,
                  (isLoading || isDisabled) && styles.micButtonDisabled,
                ]}
                onPress={handleVoiceInput}
                disabled={isLoading || isDisabled}
              >
                {isRecording ? (
                  <View style={styles.recordingIndicator}>
                    <MicrophoneIcon size={20} color="#ffffff" />
                    <View style={styles.recordingDot} />
                  </View>
                ) : (
                  <MicrophoneIcon size={20} color="#94a3b8" />
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                styles.sendButton,
                (isLoading || isDisabled) && styles.sendButtonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={isLoading || isDisabled}
            >
              <PaperAirplaneIcon size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  paneContainer: {
    flex: 1,
    backgroundColor: "#1e293b",
    borderRadius: 8,
    overflow: "hidden",
  },
  header: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerText: {fontSize: 24, fontWeight: "bold", color: "#ffffff"},
  messageCounter: {
    backgroundColor: "#334155",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  messageCountText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#cbd5e1",
  },
  messageCountWarning: {
    color: "#fbbf24",
  },
  messageCountLimit: {
    color: "#ef4444",
  },
  chatList: {flex: 1, paddingHorizontal: 16},
  chatListContent: {paddingTop: 16, paddingBottom: 8},
  bottomContainer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#334155",
    gap: 16,
  },
  inputContainer: {flexDirection: "row", alignItems: "center", gap: 8},
  textInput: {
    flex: 1,
    backgroundColor: "#334155",
    borderWidth: 1,
    borderColor: "#475569",
    borderRadius: 9999,
    paddingVertical: 10,
    paddingHorizontal: 16,
    color: "#ffffff",
    fontSize: 16,
  },
  sendButton: {
    backgroundColor: "#0ea5e9",
    borderRadius: 9999,
    padding: 12,
  },
  sendButtonDisabled: {
    backgroundColor: "#475569",
  },
  messageBase: {
    padding: 12,
    borderRadius: 8,
    maxWidth: "80%",
    marginBottom: 8,
  },
  userMessage: {
    backgroundColor: "#0ea5e9",
  },
  botMessage: {
    backgroundColor: "#475569",
  },
  systemMessage: {
    backgroundColor: "transparent",
    paddingVertical: 4,
  },
  userMessageText: {
    color: "#ffffff",
    fontSize: 16,
  },
  botMessageText: {
    color: "#e2e8f0",
    fontSize: 16,
  },
  systemMessageText: {
    color: "#94a3b8",
    fontSize: 12,
    textAlign: "center",
  },
  // Suggested Prompts Styles
  suggestedPromptsContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#334155",
  },
  suggestedPromptsTitle: {
    color: "#94a3b8",
    fontSize: 14,
    marginBottom: 8,
    fontWeight: "500",
  },
  suggestedPrompts: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  suggestedPrompt: {
    backgroundColor: "#334155",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#475569",
  },
  suggestedPromptText: {
    color: "#cbd5e1",
    fontSize: 12,
    fontWeight: "500",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  personsButton: {
    backgroundColor: "#334155",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#475569",
  },
  personsButtonText: {
    color: "#38bdf8",
    fontSize: 12,
    fontWeight: "600",
  },
  confirmationContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#334155",
    backgroundColor: "#1e293b",
  },
  confirmationTitle: {
    color: "#f1c40f",
    fontSize: 14,
    marginBottom: 12,
    fontWeight: "600",
    textAlign: "center",
  },
  confirmationButtons: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  confirmButton: {
    backgroundColor: "#22c55e",
    borderColor: "#16a34a",
  },
  cancelButton: {
    backgroundColor: "#ef4444",
    borderColor: "#dc2626",
  },
  confirmButtonText: {
    color: "#ffffff",
    fontWeight: "600",
  },
  cancelButtonText: {
    color: "#ffffff",
    fontWeight: "600",
  },
  micButton: {
    backgroundColor: "#334155",
    borderRadius: 9999,
    padding: 12,
    marginRight: 8,
  },
  micButtonActive: {
    backgroundColor: "#ef4444",
  },
  micButtonDisabled: {
    backgroundColor: "#475569",
  },
  recordingIndicator: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  recordingDot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#ffffff",
  },
});
