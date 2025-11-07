import React, {useState, useEffect, useRef} from "react";
import {
  SafeAreaView,
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Platform,
  Alert,
  TextInput,
  Modal,
} from "react-native";
import {StatusBar} from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import {Chat} from "@google/genai";

import {ReceiptPane} from "./components/ReceiptPane";
import {ChatPane} from "./components/ChatPane";
import {BillSummary as BillSummaryComponent} from "./components/BillSummary";
import {ReceiptData, BillSummary, ChatMessage, SavedReceipt} from "./types";
import {processReceipt, createBillSplitChat} from "./services/geminiService";
import {ApiKeyPrompt} from "./components/ApiKeyPrompt";
import {ReceiptIcon} from "./components/icons/ReceiptIcon";
import {ChatIcon} from "./components/icons/ChatIcon";
import {SummaryIcon} from "./components/icons/SummaryIcon";

type ActiveTab = "receipt" | "chat" | "summary";

const App: React.FC = () => {
  // API Key management
  const [apiKey, setApiKey] = useState<string>(() => {
    // Try to get API key from environment variables first
    return (
      process.env.EXPO_PUBLIC_GEMINI_API_KEY ||
      process.env.API_KEY ||
      process.env.GEMINI_API_KEY ||
      ""
    );
  });

  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [billSummary, setBillSummary] = useState<BillSummary | null>(null);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("receipt");
  const [savedReceipts, setSavedReceipts] = useState<SavedReceipt[]>([]);
  const [currentReceiptImage, setCurrentReceiptImage] = useState<string | null>(
    null
  );
  const [currentLoadedReceipt, setCurrentLoadedReceipt] =
    useState<SavedReceipt | null>(null);
  const [messageCount, setMessageCount] = useState<number>(0);
  const [numberOfPersons, setNumberOfPersons] = useState<number | null>(null);
  const [showPersonsModal, setShowPersonsModal] = useState<boolean>(true);
  const [personsInput, setPersonsInput] = useState<string>("");
  const [pendingPersonsChange, setPendingPersonsChange] = useState<
    number | null
  >(null);

  const chatRef = useRef<Chat | null>(null);
  const MAX_MESSAGES_PER_RECEIPT = 30;
  const isLoadingSavedReceiptRef = useRef(false);

  useEffect(() => {
    if (receiptData && apiKey && numberOfPersons) {
      chatRef.current = createBillSplitChat(
        apiKey,
        receiptData,
        numberOfPersons
      );

      // Only reset chat and bill summary if this is a new receipt upload (not loading saved)
      if (!isLoadingSavedReceiptRef.current) {
        setChatHistory([
          {
            sender: "system",
            text: `Receipt uploaded! Ready to split the bill among ${numberOfPersons} ${
              numberOfPersons === 1 ? "person" : "people"
            }. How would you like to divide the items?`,
          },
        ]);
        setBillSummary(null);
        setMessageCount(1); // Count the initial system message
        setActiveTab("chat"); // Switch to chat tab after upload
      }

      // Reset the flag after processing
      isLoadingSavedReceiptRef.current = false;
    }
  }, [receiptData, apiKey, numberOfPersons]);

  const handleImageSelection = async (source: "library" | "camera") => {
    try {
      let result;

      if (source === "library") {
        // Request media library permissions
        const permissionResult =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
          Alert.alert(
            "Permission Required",
            "Please allow access to your photo library to select a receipt image."
          );
          return;
        }

        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: "images",
          allowsEditing: true,
          aspect: [3, 4], // Changed from [4,3] to [3,4] for vertical receipts
          quality: 1,
          base64: true,
        });
      } else {
        // Request camera permissions
        const permissionResult =
          await ImagePicker.requestCameraPermissionsAsync();
        if (!permissionResult.granted) {
          Alert.alert(
            "Permission Required",
            "Please allow camera access to take a photo of your receipt."
          );
          return;
        }

        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [3, 4], // Vertical aspect ratio for receipts
          quality: 1,
          base64: true,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (asset.base64) {
          setCurrentReceiptImage(asset.uri);
          setCurrentLoadedReceipt(null); // Clear loaded receipt when uploading new image
          setIsLoading(true);
          setError(null);
          try {
            const mimeType = asset.mimeType || "image/jpeg";
            const data = await processReceipt(apiKey, asset.base64, mimeType);
            setReceiptData(data);
          } catch (e) {
            console.error(e);
            setError("Failed to process receipt. Please try another image.");
          } finally {
            setIsLoading(false);
          }
        }
      }
    } catch (error) {
      console.error("Error with image:", error);
      Alert.alert("Error", "Failed to process image. Please try again.");
    }
  };

  const handleFileUpload = () => {
    Alert.alert("Select Image Source", "Choose how to add your receipt image", [
      {text: "Take Picture", onPress: () => handleImageSelection("camera")},
      {
        text: "Choose from Gallery",
        onPress: () => handleImageSelection("library"),
      },
      {text: "Cancel", style: "cancel"},
    ]);
  };

  const handleSendMessage = async (message: string) => {
    if (!chatRef.current) {
      // Try to recreate chat if conditions are met
      if (receiptData && apiKey && numberOfPersons) {
        chatRef.current = createBillSplitChat(
          apiKey,
          receiptData,
          numberOfPersons
        );
      } else {
        Alert.alert(
          "Error",
          "Chat is not ready. Please make sure you have uploaded a receipt and set the number of persons."
        );
        return;
      }
    }

    const messageText = message.toLowerCase().trim();

    // Handle pending persons change confirmation
    if (pendingPersonsChange) {
      if (
        messageText === "yes" ||
        messageText === "y" ||
        messageText === "confirm"
      ) {
        setChatHistory((prev) => [...prev, {sender: "user", text: message}]);
        setMessageCount((prev) => prev + 1);
        confirmPersonsChange();
        return;
      } else if (
        messageText === "no" ||
        messageText === "n" ||
        messageText === "cancel"
      ) {
        setChatHistory((prev) => [...prev, {sender: "user", text: message}]);
        setMessageCount((prev) => prev + 1);
        cancelPersonsChange();
        return;
      }
      // If not yes/no, treat as regular message but still ask for confirmation
    }

    // Check if user wants to change number of persons
    const changePersonsKeywords = [
      "change number of people",
      "change people count",
      "change persons",
      "different number of people",
      "split among",
      "split between",
      "change to",
      "make it",
      "now we have",
      "actually we are",
    ];

    const wantsToChangePeople = changePersonsKeywords.some((keyword) =>
      messageText.includes(keyword)
    );

    // Extract number from message if it seems like they want to change people count
    const numberMatch = messageText.match(/(\d+)\s*(people|persons?|guys?)/);
    const detectedNumber = numberMatch ? parseInt(numberMatch[1]) : null;

    if (
      (wantsToChangePeople || numberMatch) &&
      detectedNumber &&
      detectedNumber !== numberOfPersons &&
      detectedNumber > 0 &&
      detectedNumber <= 20
    ) {
      setChatHistory((prev) => [...prev, {sender: "user", text: message}]);
      setMessageCount((prev) => prev + 1);
      handlePersonsChangeConfirmation(detectedNumber);
      return;
    }

    // Check message limit before processing
    if (messageCount >= MAX_MESSAGES_PER_RECEIPT) {
      Alert.alert(
        "Message Limit Reached",
        `You've reached the 30-message limit for this receipt. Start a new receipt or save this one to continue with fresh limits.`,
        [{text: "OK"}]
      );
      return;
    }

    // Warning when approaching limit
    if (messageCount === MAX_MESSAGES_PER_RECEIPT - 5) {
      Alert.alert(
        "Approaching Message Limit",
        `You have 5 messages remaining for this receipt. Consider saving your progress.`,
        [{text: "Continue"}]
      );
    }

    setChatHistory((prev) => [...prev, {sender: "user", text: message}]);
    setMessageCount((prev) => prev + 1); // Increment for user message
    setIsLoading(true);

    try {
      const result = await chatRef.current.sendMessage({message});
      const functionCalls = result.functionCalls;
      if (functionCalls && functionCalls.length > 0) {
        const fc = functionCalls[0];
        if (fc.name === "updateBillSummary" && fc.args.summary) {
          const summaryArray = fc.args.summary as {
            personName: string;
            total: number;
            items: any[];
          }[];
          const summary: BillSummary = summaryArray.reduce((acc, curr) => {
            acc[curr.personName] = {total: curr.total, items: curr.items};
            return acc;
          }, {} as BillSummary);
          setBillSummary(summary);
          setChatHistory((prev) => [
            ...prev,
            {
              sender: "bot",
              text: "Perfect! I've calculated the final summary. Check the Summary tab to see who owes what!",
            },
          ]);
          setMessageCount((prev) => prev + 1); // Increment for bot message
          // Automatically switch to summary tab when bill is split
          setActiveTab("summary");
        }
      } else {
        setChatHistory((prev) => [...prev, {sender: "bot", text: result.text}]);
        setMessageCount((prev) => prev + 1); // Increment for bot message
      }
    } catch (e) {
      console.error(e);
      setChatHistory((prev) => [
        ...prev,
        {
          sender: "bot",
          text: "Sorry, I encountered an error. Please try again.",
        },
      ]);
      setMessageCount((prev) => prev + 1); // Increment for error message
    } finally {
      setIsLoading(false);
    }
  };

  const handleApiKeySet = (newApiKey: string) => {
    setApiKey(newApiKey);
  };

  const handlePersonsSubmit = () => {
    const persons = parseInt(personsInput.trim());
    if (persons && persons > 0 && persons <= 20) {
      // Reasonable limit
      setNumberOfPersons(persons);
      setShowPersonsModal(false);
      setPersonsInput("");

      // If we have receipt data and this is after a change, recreate chat
      if (receiptData && apiKey && chatHistory.length === 0) {
        setChatHistory([
          {
            sender: "system",
            text: `Ready to split the bill among ${persons} ${
              persons === 1 ? "person" : "people"
            }. How would you like to divide the items?`,
          },
        ]);
        setMessageCount(1);
      }
    } else {
      Alert.alert(
        "Invalid Input",
        "Please enter a number between 1 and 20 for the number of persons."
      );
    }
  };

  const handleChangePersons = () => {
    Alert.alert(
      "Change Number of Persons",
      `Currently splitting among ${numberOfPersons || "?"} ${
        numberOfPersons === 1 ? "person" : "people"
      }. This will reset your current chat conversation but keep the receipt data.`,
      [
        {text: "Cancel", style: "cancel"},
        {
          text: "Change",
          style: "destructive",
          onPress: () => {
            setShowPersonsModal(true);
            setPersonsInput("");
            // Reset chat but keep receipt and bill summary
            setChatHistory([]);
            setMessageCount(0);
            setBillSummary(null);
            setNumberOfPersons(null); // Reset this to trigger useEffect when new number is set
            chatRef.current = null;
          },
        },
      ]
    );
  };

  const handlePersonsChangeConfirmation = (newPersonCount: number) => {
    // Add bot message asking for confirmation
    setChatHistory((prev) => [
      ...prev,
      {
        sender: "bot",
        text: `I detected you want to change to ${newPersonCount} ${
          newPersonCount === 1 ? "person" : "people"
        }. Currently we're splitting among ${numberOfPersons} ${
          numberOfPersons === 1 ? "person" : "people"
        }. This will reset our conversation but keep your receipt. Reply "yes" to confirm or "no" to keep the current setting.`,
      },
    ]);
    setMessageCount((prev) => prev + 1);
    setPendingPersonsChange(newPersonCount);
  };

  const confirmPersonsChange = () => {
    if (pendingPersonsChange) {
      const newCount = pendingPersonsChange;
      setNumberOfPersons(newCount);
      setPendingPersonsChange(null);

      // Reset chat but keep receipt
      setChatHistory([
        {
          sender: "system",
          text: `Number of people updated to ${newCount}. Ready to split the bill among ${newCount} ${
            newCount === 1 ? "person" : "people"
          }. How would you like to divide the items?`,
        },
      ]);
      setMessageCount(1);
      setBillSummary(null);
      chatRef.current = null; // Will be recreated by useEffect
    }
  };

  const cancelPersonsChange = () => {
    setPendingPersonsChange(null);
    setChatHistory((prev) => [
      ...prev,
      {
        sender: "bot",
        text: `Okay, keeping the current setting of ${numberOfPersons} ${
          numberOfPersons === 1 ? "person" : "people"
        }. How can I help you split the bill?`,
      },
    ]);
    setMessageCount((prev) => prev + 1);
  };

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveReceiptName, setSaveReceiptName] = useState("");

  const handleSaveReceipt = () => {
    if (!receiptData) return;

    // Check if this is a loaded receipt that can be overwritten
    if (currentLoadedReceipt) {
      Alert.alert(
        "Save Receipt",
        `Do you want to overwrite "${currentLoadedReceipt.name}" or save as a new receipt?`,
        [
          {text: "Cancel", style: "cancel"},
          {
            text: "Overwrite",
            onPress: () => overwriteReceipt(),
          },
          {
            text: "Save as New",
            onPress: () => saveAsNewReceipt(),
          },
        ]
      );
    } else {
      saveAsNewReceipt();
    }
  };

  const overwriteReceipt = () => {
    if (!currentLoadedReceipt || !receiptData) return;

    const updatedReceipt: SavedReceipt = {
      ...currentLoadedReceipt,
      receiptData,
      billSummary: billSummary || undefined,
      imageUri: currentReceiptImage || undefined,
      date: new Date().toISOString(), // Update the date
      messageCount: messageCount,
      numberOfPersons: numberOfPersons || undefined,
    };

    setSavedReceipts((prev) =>
      prev.map((receipt) =>
        receipt.id === currentLoadedReceipt.id ? updatedReceipt : receipt
      )
    );
    setCurrentLoadedReceipt(updatedReceipt);
    Alert.alert("Success", "Receipt updated successfully!");
  };

  const saveAsNewReceipt = () => {
    if (!receiptData) return;

    if (Platform.OS === "ios") {
      Alert.prompt(
        "Save Receipt",
        "Enter a name for this receipt:",
        (text) => {
          if (text && text.trim()) {
            const newReceipt: SavedReceipt = {
              id: Date.now().toString(),
              name: text.trim(),
              date: new Date().toISOString(),
              receiptData,
              billSummary: billSummary || undefined,
              imageUri: currentReceiptImage || undefined,
              messageCount: messageCount,
              numberOfPersons: numberOfPersons || undefined,
            };
            setSavedReceipts((prev) => [newReceipt, ...prev]);
            setCurrentLoadedReceipt(newReceipt);
            Alert.alert("Success", "Receipt saved successfully!");
          }
        },
        "plain-text",
        `Receipt ${new Date().toLocaleDateString()}`
      );
    } else {
      setSaveReceiptName(`Receipt ${new Date().toLocaleDateString()}`);
      setShowSaveModal(true);
    }
  };

  const confirmSaveReceipt = () => {
    if (saveReceiptName.trim()) {
      const newReceipt: SavedReceipt = {
        id: Date.now().toString(),
        name: saveReceiptName.trim(),
        date: new Date().toISOString(),
        receiptData: receiptData!,
        billSummary: billSummary || undefined,
        imageUri: currentReceiptImage || undefined,
        messageCount: messageCount,
        numberOfPersons: numberOfPersons || undefined,
      };
      setSavedReceipts((prev) => [newReceipt, ...prev]);
      setCurrentLoadedReceipt(newReceipt);
      Alert.alert("Success", "Receipt saved successfully!");
      setShowSaveModal(false);
      setSaveReceiptName("");
    }
  };

  const handleLoadReceipt = (savedReceipt: SavedReceipt) => {
    isLoadingSavedReceiptRef.current = true;
    setCurrentLoadedReceipt(savedReceipt);
    setReceiptData(savedReceipt.receiptData);
    setBillSummary(savedReceipt.billSummary || null);
    setCurrentReceiptImage(savedReceipt.imageUri || null);
    setMessageCount(savedReceipt.messageCount || 1); // Restore message count or default to 1

    // Restore numberOfPersons or prompt for it if not available
    if (savedReceipt.numberOfPersons) {
      setNumberOfPersons(savedReceipt.numberOfPersons);
      setShowPersonsModal(false);
    } else {
      setNumberOfPersons(null);
      setShowPersonsModal(true);
    }
    setChatHistory([
      {
        sender: "system",
        text: `Loaded saved receipt: ${savedReceipt.name}. ${
          savedReceipt.billSummary
            ? "Previous split loaded!"
            : savedReceipt.numberOfPersons
            ? `Ready to split among ${savedReceipt.numberOfPersons} ${
                savedReceipt.numberOfPersons === 1 ? "person" : "people"
              }. How should we divide the items?`
            : "How should we split the bill?"
        }`,
      },
    ]);
    setActiveTab(savedReceipt.billSummary ? "summary" : "chat");
  };

  const handleNewReceipt = () => {
    Alert.alert(
      "New Receipt",
      "This will clear the current receipt. Are you sure?",
      [
        {text: "Cancel", style: "cancel"},
        {
          text: "Yes, Start New",
          onPress: () => {
            setReceiptData(null);
            setBillSummary(null);
            setChatHistory([]);
            setCurrentReceiptImage(null);
            setCurrentLoadedReceipt(null);
            setMessageCount(0);
            setError(null);
            setActiveTab("receipt");
            setNumberOfPersons(null);
            setShowPersonsModal(true);
            chatRef.current = null;
          },
        },
      ]
    );
  };

  const hasApiKey =
    apiKey && apiKey.length > 0 && apiKey !== "your_api_key_here";

  if (!hasApiKey) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.promptContainer}>
          <ApiKeyPrompt onApiKeySet={handleApiKeySet} />
        </View>
      </SafeAreaView>
    );
  }

  if (showPersonsModal || numberOfPersons === null) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        <Modal
          visible={showPersonsModal}
          animationType="slide"
          transparent={true}
        >
          <View style={styles.saveModalOverlay}>
            <View style={styles.saveModalContainer}>
              <Text style={styles.saveModalTitle}>Bill Splitter</Text>
              <Text style={styles.saveModalSubtitle}>
                How many people will be splitting the bill?
              </Text>
              <TextInput
                style={styles.saveModalInput}
                placeholder="Enter number of persons"
                placeholderTextColor="#94a3b8"
                value={personsInput}
                onChangeText={setPersonsInput}
                keyboardType="numeric"
                maxLength={2}
                autoFocus={true}
                onSubmitEditing={handlePersonsSubmit}
              />
              <View style={styles.saveModalButtons}>
                <TouchableOpacity
                  style={[styles.saveModalButton, styles.saveModalSaveButton]}
                  onPress={handlePersonsSubmit}
                >
                  <Text style={styles.saveModalSaveText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {activeTab === "receipt" && (
          <ReceiptPane
            receiptData={receiptData}
            onFileUpload={handleFileUpload}
            isLoading={isLoading && !receiptData}
            error={error}
            onSaveReceipt={handleSaveReceipt}
            onNewReceipt={handleNewReceipt}
            onLoadReceipt={handleLoadReceipt}
            savedReceipts={savedReceipts}
            billSummary={billSummary}
          />
        )}
        {activeTab === "chat" && (
          <ChatPane
            onSendMessage={handleSendMessage}
            chatHistory={chatHistory}
            isLoading={isLoading && !!receiptData}
            isDisabled={!receiptData || !numberOfPersons}
            receiptData={receiptData}
            messageCount={messageCount}
            maxMessages={MAX_MESSAGES_PER_RECEIPT}
            numberOfPersons={numberOfPersons}
            onChangePersons={handleChangePersons}
            pendingPersonsChange={pendingPersonsChange}
          />
        )}
        {activeTab === "summary" && (
          <BillSummaryComponent summary={billSummary} />
        )}
      </View>
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab("receipt")}
        >
          <ReceiptIcon
            size={28}
            color={activeTab === "receipt" ? "#38bdf8" : "#94a3b8"}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === "receipt" && styles.tabLabelActive,
            ]}
          >
            Receipt
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab("chat")}
          disabled={!receiptData}
        >
          <ChatIcon
            size={28}
            color={
              activeTab === "chat"
                ? "#38bdf8"
                : !receiptData
                ? "#475569"
                : "#94a3b8"
            }
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === "chat" && styles.tabLabelActive,
              !receiptData && styles.tabLabelDisabled,
            ]}
          >
            Chat & Split
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab("summary")}
          disabled={!billSummary}
        >
          <SummaryIcon
            size={28}
            color={
              activeTab === "summary"
                ? "#38bdf8"
                : !billSummary
                ? "#475569"
                : "#94a3b8"
            }
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === "summary" && styles.tabLabelActive,
              !billSummary && styles.tabLabelDisabled,
            ]}
          >
            Summary
          </Text>
        </TouchableOpacity>
      </View>

      {/* Save Receipt Modal (Android) */}
      <Modal visible={showSaveModal} animationType="slide" transparent={true}>
        <View style={styles.saveModalOverlay}>
          <View style={styles.saveModalContainer}>
            <Text style={styles.saveModalTitle}>Save Receipt</Text>
            <Text style={styles.saveModalSubtitle}>
              Enter a name for this receipt:
            </Text>
            <TextInput
              style={styles.saveModalInput}
              value={saveReceiptName}
              onChangeText={setSaveReceiptName}
              placeholder="Receipt name..."
              placeholderTextColor="#94a3b8"
              autoFocus={true}
            />
            <View style={styles.saveModalButtons}>
              <TouchableOpacity
                style={[styles.saveModalButton, styles.saveModalCancelButton]}
                onPress={() => {
                  setShowSaveModal(false);
                  setSaveReceiptName("");
                }}
              >
                <Text style={styles.saveModalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveModalButton, styles.saveModalSaveButton]}
                onPress={confirmSaveReceipt}
              >
                <Text style={styles.saveModalSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  promptContainer: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
  },
  content: {
    flex: 1,
    padding: Platform.OS === "android" ? 8 : 16,
    paddingBottom: 0,
  },
  tabBar: {
    flexDirection: "row",
    height: 80,
    backgroundColor: "#1e293b",
    borderTopWidth: 1,
    borderTopColor: "#334155",
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabLabel: {
    fontSize: 12,
    color: "#94a3b8",
    marginTop: 4,
  },
  tabLabelActive: {
    color: "#38bdf8",
    fontWeight: "600",
  },
  tabLabelDisabled: {
    color: "#475569",
  },
  // Save Modal Styles
  saveModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  saveModalContainer: {
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 24,
    width: "85%",
    maxWidth: 350,
  },
  saveModalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 8,
  },
  saveModalSubtitle: {
    fontSize: 16,
    color: "#94a3b8",
    marginBottom: 20,
  },
  saveModalInput: {
    backgroundColor: "#334155",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: "#ffffff",
    marginBottom: 24,
  },
  saveModalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  saveModalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  saveModalCancelButton: {
    backgroundColor: "#475569",
  },
  saveModalSaveButton: {
    backgroundColor: "#38bdf8",
  },
  saveModalCancelText: {
    color: "#e2e8f0",
    fontSize: 16,
    fontWeight: "600",
  },
  saveModalSaveText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});

export default App;
