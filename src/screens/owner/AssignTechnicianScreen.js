import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ticketApi } from '../../api/client';
import { notify } from '../../components/confirm';
import { EmployeeAssignPanel } from '../../components/EmployeeAssignPanel';
import { CONTENT_MAX } from '../../theme/responsive';

export default function AssignTechnicianScreen({ route, navigation }) {
  const { ticketId } = route.params || {};

  // Throws on failure so the shared panel keeps the popup open and shows the error inline.
  const onAssign = async (tech) => {
    const technicianId = tech?.id;
    if (!ticketId || !technicianId) throw new Error('This booking is missing an id.');
    await ticketApi.patch(`/tickets/${ticketId}`, { body: { assignedTechnicianId: technicianId } });
    notify('Technician assigned', 'Returning to the previous screen.', { preset: 'done' });
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.list}>
        <Text style={styles.hint}>Select a checked-in employee to assign this booking.</Text>
        <EmployeeAssignPanel currentId={route.params?.currentTechnicianId} onConfirm={onAssign} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  // Tablets: cap and centre the list instead of stretching rows edge-to-edge.
  list: { padding: 12, paddingBottom: 24, width: '100%', maxWidth: CONTENT_MAX.list, alignSelf: 'center' },
  hint: { fontSize: 13, color: '#6B7280', marginBottom: 10 },
});
