import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { BillSummary as BillSummaryType } from '../types';

interface BillSummaryProps {
  summary: BillSummaryType | null;
}

export const BillSummary: React.FC<BillSummaryProps> = ({ summary }) => {
  if (!summary || Object.keys(summary).length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No assignments yet. Tell me who had what!</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bill Summary</Text>
      {Object.entries(summary).map(([person, details]) => (
        <View key={person} style={styles.personContainer}>
          <View style={styles.personHeader}>
            <Text style={styles.personName}>{person}</Text>
            <Text style={styles.personTotal}>${details.total.toFixed(2)}</Text>
          </View>
          {details.items.map((item, index) => (
              <View key={index} style={styles.itemRow}>
                <Text style={styles.itemName}>- {item.name}</Text>
                <Text style={styles.itemPrice}>${item.price.toFixed(2)}</Text>
              </View>
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  emptyContainer: {
    padding: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(51, 65, 85, 0.5)',
    alignItems: 'center',
  },
  emptyText: {
    color: '#94a3b8',
  },
  container: {
    padding: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(51, 65, 85, 0.5)',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#475569',
    paddingBottom: 8,
    marginBottom: 8,
  },
  personContainer: {
      marginVertical: 8,
  },
  personHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  personName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#7dd3fc',
  },
  personTotal: {
    fontFamily: 'monospace',
    fontSize: 18,
    fontWeight: 'bold',
    color: '#7dd3fc',
  },
  itemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 4,
      paddingLeft: 8,
  },
  itemName: {
    fontSize: 14,
    color: '#94a3b8',
  },
  itemPrice: {
    fontFamily: 'monospace',
    fontSize: 14,
    color: '#94a3b8',
  },
});
