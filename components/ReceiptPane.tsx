import React, {useState} from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  FlatList,
} from "react-native";
import {ReceiptData, SavedReceipt, BillSummary} from "../types";
import {UploadIcon} from "./icons/UploadIcon";

// This interface defines the expected response from a native image picker library.
export interface ImagePickerResponse {
  base64: string;
  type: string;
}

interface ReceiptPaneProps {
  receiptData: ReceiptData | null;
  onFileUpload: () => void;
  isLoading: boolean;
  error: string | null;
  onSaveReceipt: () => void;
  onNewReceipt: () => void;
  onLoadReceipt: (savedReceipt: SavedReceipt) => void;
  savedReceipts: SavedReceipt[];
  billSummary: BillSummary | null;
}

const ReceiptItemDisplay: React.FC<{
  name: string;
  quantity: number;
  price: number;
}> = ({name, quantity, price}) => (
  <View style={styles.itemContainer}>
    <View style={{flex: 1, paddingRight: 8}}>
      <Text style={styles.itemName}>{name}</Text>
      {quantity > 1 && <Text style={styles.itemQuantity}>Qty: {quantity}</Text>}
    </View>
    <Text style={styles.itemPrice}>${price.toFixed(2)}</Text>
  </View>
);

const FileUploadArea: React.FC<{
  onFileUpload: () => void;
  isLoading: boolean;
  error: string | null;
}> = ({onFileUpload, isLoading, error}) => {
  if (isLoading) {
    return (
      <View style={styles.uploadContainer}>
        <ActivityIndicator size="large" color="#38bdf8" />
        <Text style={styles.loadingText}>Analyzing Receipt...</Text>
        <Text style={styles.loadingSubtext}>This might take a moment.</Text>
      </View>
    );
  }

  return (
    <View style={styles.uploadContainer}>
      <TouchableOpacity onPress={onFileUpload} style={styles.uploadButton}>
        <UploadIcon size={48} color="#94a3b8" />
        <Text style={styles.uploadTitle}>Upload a receipt</Text>
        <Text style={styles.uploadSubtitle}>Tap to select an image</Text>
        {error && <Text style={styles.errorText}>{error}</Text>}
      </TouchableOpacity>
    </View>
  );
};

export const ReceiptPane: React.FC<ReceiptPaneProps> = ({
  receiptData,
  onFileUpload,
  isLoading,
  error,
  onSaveReceipt,
  onNewReceipt,
  onLoadReceipt,
  savedReceipts,
  billSummary,
}) => {
  const [showSavedReceipts, setShowSavedReceipts] = useState(false);

  return (
    <View style={styles.paneContainer}>
      <View style={styles.header}>
        <Text style={styles.headerText}>Receipt Details</Text>
        <View style={styles.headerButtons}>
          {savedReceipts.length > 0 && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => setShowSavedReceipts(true)}
            >
              <Text style={styles.headerButtonText}>
                Saved ({savedReceipts.length})
              </Text>
            </TouchableOpacity>
          )}
          {billSummary && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={onSaveReceipt}
            >
              <Text style={styles.headerButtonText}>Save</Text>
            </TouchableOpacity>
          )}
          {receiptData && (
            <TouchableOpacity
              style={styles.headerButton}
              onPress={onFileUpload}
            >
              <Text style={styles.headerButtonText}>Reupload</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.headerButton, styles.newButton]}
            onPress={onNewReceipt}
          >
            <Text style={styles.headerButtonText}>New</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.content}>
        {receiptData ? (
          <ScrollView>
            {receiptData.items.map((item, index) => (
              <ReceiptItemDisplay key={`${item.name}-${index}`} {...item} />
            ))}
            <View style={styles.summaryContainer}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal:</Text>
                <Text style={styles.summaryValue}>
                  ${receiptData.subtotal.toFixed(2)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Tax:</Text>
                <Text style={styles.summaryValue}>
                  ${receiptData.tax.toFixed(2)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Tip:</Text>
                <Text style={styles.summaryValue}>
                  ${receiptData.tip.toFixed(2)}
                </Text>
              </View>
              <View style={[styles.summaryRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total:</Text>
                <Text style={styles.totalValue}>
                  ${receiptData.total.toFixed(2)}
                </Text>
              </View>
            </View>

            {/* Bill Summary Section */}
            {billSummary && (
              <View style={styles.billSummaryContainer}>
                <Text style={styles.billSummaryTitle}>Bill Split</Text>
                {Object.entries(billSummary).map(
                  ([personName, personSummary]) => (
                    <View
                      key={personName}
                      style={styles.personSummaryContainer}
                    >
                      <View style={styles.personHeader}>
                        <Text style={styles.personName}>{personName}</Text>
                        <Text style={styles.personTotal}>
                          ${personSummary.total.toFixed(2)}
                        </Text>
                      </View>
                      {personSummary.items.map((item, index) => (
                        <View key={index} style={styles.personItem}>
                          <Text style={styles.personItemName}>
                            • {item.name}
                          </Text>
                          <Text style={styles.personItemPrice}>
                            ${item.price.toFixed(2)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )
                )}
              </View>
            )}
          </ScrollView>
        ) : (
          <FileUploadArea
            onFileUpload={onFileUpload}
            isLoading={isLoading}
            error={error}
          />
        )}
      </View>

      {/* Saved Receipts Modal */}
      <Modal
        visible={showSavedReceipts}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Saved Receipts</Text>
              <TouchableOpacity onPress={() => setShowSavedReceipts(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={savedReceipts}
              keyExtractor={(item) => item.id}
              renderItem={({item}) => (
                <TouchableOpacity
                  style={styles.savedReceiptItem}
                  onPress={() => {
                    onLoadReceipt(item);
                    setShowSavedReceipts(false);
                  }}
                >
                  <View style={styles.savedReceiptInfo}>
                    <Text style={styles.savedReceiptName}>{item.name}</Text>
                    <Text style={styles.savedReceiptDate}>
                      {new Date(item.date).toLocaleDateString()}
                    </Text>
                    <Text style={styles.savedReceiptTotal}>
                      Total: ${item.receiptData.total.toFixed(2)}
                    </Text>
                  </View>
                  {item.billSummary && (
                    <View style={styles.splitIndicator}>
                      <Text style={styles.splitText}>Split ✓</Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}
              style={styles.savedReceiptsList}
            />
          </View>
        </View>
      </Modal>
    </View>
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
  headerText: {fontSize: 24, fontWeight: "bold", color: "#ffffff", flex: 1},
  headerButtons: {
    flexDirection: "row",
    gap: 8,
  },
  headerButton: {
    backgroundColor: "#38bdf8",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  newButton: {
    backgroundColor: "#10b981",
  },
  headerButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
  },
  content: {flex: 1, padding: 16},
  uploadContainer: {flex: 1, alignItems: "center", justifyContent: "center"},
  uploadButton: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#475569",
    borderStyle: "dashed",
    borderRadius: 12,
    padding: 24,
  },
  uploadTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#e2e8f0",
    marginTop: 16,
  },
  uploadSubtitle: {fontSize: 16, color: "#94a3b8"},
  loadingText: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: "600",
    color: "#cbd5e1",
  },
  loadingSubtext: {fontSize: 16, color: "#94a3b8"},
  errorText: {marginTop: 16, color: "#f87171"},
  itemContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#475569",
  },
  itemName: {fontWeight: "500", color: "#e2e8f0", fontSize: 16},
  itemQuantity: {fontSize: 12, color: "#94a3b8"},
  itemPrice: {fontFamily: "monospace", color: "#cbd5e1", fontSize: 16},
  summaryContainer: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 2,
    borderTopColor: "#475569",
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  summaryLabel: {fontFamily: "monospace", color: "#94a3b8", fontSize: 14},
  summaryValue: {fontFamily: "monospace", fontSize: 14, color: "#cbd5e1"},
  totalRow: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#334155",
  },
  totalLabel: {fontSize: 18, fontWeight: "bold", color: "#e2e8f0"},
  totalValue: {fontSize: 18, fontWeight: "bold", color: "#38bdf8"},
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "#1e293b",
    borderRadius: 12,
    width: "90%",
    maxHeight: "80%",
    padding: 0,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ffffff",
  },
  closeButton: {
    fontSize: 24,
    color: "#94a3b8",
    fontWeight: "bold",
  },
  savedReceiptsList: {
    maxHeight: 400,
  },
  savedReceiptItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  savedReceiptInfo: {
    flex: 1,
  },
  savedReceiptName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#e2e8f0",
    marginBottom: 4,
  },
  savedReceiptDate: {
    fontSize: 12,
    color: "#94a3b8",
    marginBottom: 2,
  },
  savedReceiptTotal: {
    fontSize: 14,
    fontWeight: "500",
    color: "#38bdf8",
  },
  splitIndicator: {
    backgroundColor: "#10b981",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  splitText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "600",
  },
  // Bill Summary Styles
  billSummaryContainer: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 2,
    borderTopColor: "#475569",
  },
  billSummaryTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#38bdf8",
    marginBottom: 16,
  },
  personSummaryContainer: {
    marginBottom: 16,
    backgroundColor: "#334155",
    borderRadius: 8,
    padding: 12,
  },
  personHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#475569",
  },
  personName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#e2e8f0",
  },
  personTotal: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#10b981",
  },
  personItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 2,
  },
  personItemName: {
    fontSize: 14,
    color: "#cbd5e1",
    flex: 1,
  },
  personItemPrice: {
    fontSize: 14,
    fontFamily: "monospace",
    color: "#94a3b8",
  },
});
