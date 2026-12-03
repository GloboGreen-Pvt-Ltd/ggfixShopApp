import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenHeader } from '../../../components/rnr';
import { ticketApi } from '../../../api/client';
import { notify } from '../../../components/confirm';
import { ResponsiveContainer } from '../../../components/responsive';
import { EmployeeAssignPanel } from '../../../components/EmployeeAssignPanel';

export default function AssignTechnicianScreen({ navigation, route }) {
  const { tickets = [], returnToTicketId } = route?.params || {};
  // Re-assign from TicketDetail: the current holder is shown but not selectable.
  const currentId = tickets.length === 1 ? tickets[0]?.assignedTechnicianId : null;

  // The list comes from the shared eligibility panel (ticket-service /technicians,
  // i.e. the technicians-table id that ticket.assignedTechnicianId is matched against).
  // Throws on failure so the panel keeps the list open and shows the error inline.
  const assign = async (tech) => {
    for (const t of tickets) {
      await ticketApi.patch(`/tickets/${t.id}`, { body: { assignedTechnicianId: tech.id } });
    }
    // No separate success screen: show the (system) toast, then —
    // re-assign from TicketDetail: pop back so its focus listener refetches;
    // new booking (Thank You page): straight to Home.
    notify('Technician assigned', `${tech.name || 'Technician'} has been assigned.`, { preset: 'done' });
    if (returnToTicketId) navigation.goBack();
    else navigation.navigate('OwnerTabs', { screen: 'Home' });
  };

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Technician Assign" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerClassName="px-4 pt-4 pb-12">
        {/* Capped + centred on tablets; phones keep full width. */}
        <ResponsiveContainer pad={false}>
          <View className="flex-row items-center mb-4">
            <Ionicons name="person" size={22} color="#111111" />
            <Text className="ml-2 font-bold text-text">All Technician List</Text>
          </View>
          <EmployeeAssignPanel
            currentId={currentId}
            emptyText="No technicians registered for this shop"
            onConfirm={assign}
          />
        </ResponsiveContainer>
      </ScrollView>
    </View>
  );
}
