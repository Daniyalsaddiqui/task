/**
 * SOLUTION (Frontend Problem 1): Appointment service helpers.
 * getAll() is role-filtered on the server; filterByPatient() adds
 * client-side defense-in-depth for dashboard display consistency.
 */
import api from './api';

const getPatientId = (appointment) => {
  const patient = appointment?.patient;
  if (!patient) return null;
  return String(patient._id || patient.id || patient);
};

export const appointmentService = {
  create: async (appointmentData) => {
    const response = await api.post('/appointments', appointmentData);
    return response.data;
  },

  getAll: async () => {
    const response = await api.get('/appointments');
    return response.data;
  },

  filterByPatient: (appointments, patientId) => {
    if (!patientId) return [];
    const normalizedId = String(patientId);
    return appointments.filter((appointment) => getPatientId(appointment) === normalizedId);
  },

  getById: async (id) => {
    const response = await api.get(`/appointments/${id}`);
    return response.data;
  },

  update: async (id, appointmentData) => {
    const response = await api.put(`/appointments/${id}`, appointmentData);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/appointments/${id}`);
    return response.data;
  },
};
