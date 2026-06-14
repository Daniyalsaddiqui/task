
import { useEffect, useState, useMemo } from 'react';
import { appointmentService } from '../../services/appointmentService';
import { userService } from '../../services/userService';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Label } from '../../components/Label';
import { format } from 'date-fns';
import { Calendar, Clock, User, X, CheckCircle2 } from 'lucide-react';

const INITIAL_FORM = {
  doctor: '',
  appointmentDate: '',
  appointmentTime: '',
  reason: '',
  symptoms: '',
};

const validateField = (name, value) => {
  switch (name) {
    case 'doctor':
      if (!value) return 'Please select a doctor';
      return '';

    case 'appointmentDate': {
      if (!value) return 'Date is required';
      const selected = new Date(`${value}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (selected < today) return 'Date must be in the future';
      return '';
    }

    case 'appointmentTime': {
      if (!value) return 'Time is required';
      const [hours, minutes] = value.split(':').map(Number);
      const totalMinutes = hours * 60 + minutes;
      const openMinutes = 9 * 60;
      const closeMinutes = 17 * 60;
      if (totalMinutes < openMinutes || totalMinutes >= closeMinutes) {
        return 'Time must be during business hours (9 AM - 5 PM)';
      }
      return '';
    }

    case 'reason':
      if (!value.trim()) return 'Reason is required';
      if (value.trim().length < 10) return 'Reason must be at least 10 characters';
      return '';

    default:
      return '';
  }
};

const validateForm = (formData) => {
  const fields = ['doctor', 'appointmentDate', 'appointmentTime', 'reason'];
  return fields.reduce((errors, field) => {
    const error = validateField(field, formData[field], formData);
    if (error) errors[field] = error;
    return errors;
  }, {});
};

const fieldClassName = (hasError) =>
  hasError
    ? 'border-red-500 focus-visible:ring-red-500'
    : '';

export const Appointments = () => {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const isFormValid = useMemo(
    () => Object.keys(validateForm(formData)).length === 0,
    [formData]
  );

  useEffect(() => {
    fetchAppointments();
    fetchDoctors();
  }, []);

  useEffect(() => {
    if (!showForm) return;
    setErrors(validateForm(formData));
  }, [formData, showForm]);

  const fetchAppointments = async () => {
    try {
      const { appointments: data } = await appointmentService.getAll();
      setAppointments(data);
    } catch (error) {
      console.error('Failed to fetch appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const { users } = await userService.getAll({ role: 'doctor' });
      setDoctors(users);
    } catch (error) {
      console.error('Failed to fetch doctors:', error);
    }
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (touched[field]) {
      setErrors((prev) => ({
        ...prev,
        [field]: validateField(field, value),
      }));
    }
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({
      ...prev,
      [field]: validateField(field, formData[field]),
    }));
  };

  const resetForm = () => {
    setFormData(INITIAL_FORM);
    setErrors({});
    setTouched({});
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationErrors = validateForm(formData);
    setErrors(validationErrors);
    setTouched({
      doctor: true,
      appointmentDate: true,
      appointmentTime: true,
      reason: true,
    });

    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    setSuccessMessage('');

    try {
      await appointmentService.create(formData);
      setShowForm(false);
      resetForm();
      setSuccessMessage('Appointment booked successfully!');
      fetchAppointments();

      setTimeout(() => setSuccessMessage(''), 5000);
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to create appointment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    if (window.confirm('Are you sure you want to cancel this appointment?')) {
      try {
        await appointmentService.update(id, { status: 'cancelled' });
        fetchAppointments();
      } catch (error) {
        alert(error.response?.data?.message || 'Failed to cancel appointment');
      }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'completed':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  if (loading) {
    return <div className="text-center py-12">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">My Appointments</h1>
          <p className="text-muted-foreground mt-2">Manage your medical appointments</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          Book Appointment
        </Button>
      </div>

      {successMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-green-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Book New Appointment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="doctor">Doctor</Label>
                  <select
                    id="doctor"
                    className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ${fieldClassName(touched.doctor && errors.doctor)}`}
                    value={formData.doctor}
                    onChange={(e) => handleFieldChange('doctor', e.target.value)}
                    onBlur={() => handleBlur('doctor')}
                    aria-invalid={Boolean(touched.doctor && errors.doctor)}
                    aria-describedby={errors.doctor ? 'doctor-error' : undefined}
                  >
                    <option value="">Select a doctor</option>
                    {doctors.map((doctor) => (
                      <option key={doctor._id} value={doctor._id}>
                        {doctor.name} {doctor.specialization && `- ${doctor.specialization}`}
                      </option>
                    ))}
                  </select>
                  {touched.doctor && errors.doctor && (
                    <p id="doctor-error" className="text-sm text-red-600">{errors.doctor}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="appointmentDate">Date</Label>
                  <Input
                    id="appointmentDate"
                    type="date"
                    value={formData.appointmentDate}
                    onChange={(e) => handleFieldChange('appointmentDate', e.target.value)}
                    onBlur={() => handleBlur('appointmentDate')}
                    min={new Date().toISOString().split('T')[0]}
                    className={fieldClassName(touched.appointmentDate && errors.appointmentDate)}
                    aria-invalid={Boolean(touched.appointmentDate && errors.appointmentDate)}
                    aria-describedby={errors.appointmentDate ? 'date-error' : undefined}
                  />
                  {touched.appointmentDate && errors.appointmentDate && (
                    <p id="date-error" className="text-sm text-red-600">{errors.appointmentDate}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="appointmentTime">Time</Label>
                  <Input
                    id="appointmentTime"
                    type="time"
                    value={formData.appointmentTime}
                    onChange={(e) => handleFieldChange('appointmentTime', e.target.value)}
                    onBlur={() => handleBlur('appointmentTime')}
                    min="09:00"
                    max="16:59"
                    className={fieldClassName(touched.appointmentTime && errors.appointmentTime)}
                    aria-invalid={Boolean(touched.appointmentTime && errors.appointmentTime)}
                    aria-describedby={errors.appointmentTime ? 'time-error' : undefined}
                  />
                  {touched.appointmentTime && errors.appointmentTime && (
                    <p id="time-error" className="text-sm text-red-600">{errors.appointmentTime}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reason">Reason</Label>
                  <Input
                    id="reason"
                    value={formData.reason}
                    onChange={(e) => handleFieldChange('reason', e.target.value)}
                    onBlur={() => handleBlur('reason')}
                    placeholder="Brief reason for visit (min. 10 characters)"
                    className={fieldClassName(touched.reason && errors.reason)}
                    aria-invalid={Boolean(touched.reason && errors.reason)}
                    aria-describedby={errors.reason ? 'reason-error' : undefined}
                  />
                  {touched.reason && errors.reason && (
                    <p id="reason-error" className="text-sm text-red-600">{errors.reason}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="symptoms">Symptoms (Optional)</Label>
                <textarea
                  id="symptoms"
                  className="flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.symptoms}
                  onChange={(e) => handleFieldChange('symptoms', e.target.value)}
                  placeholder="Describe your symptoms..."
                />
              </div>

              <div className="flex space-x-2">
                <Button type="submit" disabled={!isFormValid || submitting}>
                  {submitting ? 'Booking...' : 'Book Appointment'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4">
        {appointments.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <p className="text-muted-foreground">No appointments found</p>
            </CardContent>
          </Card>
        ) : (
          appointments.map((appointment) => (
            <Card key={appointment._id}>
              <CardContent className="pt-6">
                <div className="flex justify-between items-start">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <User className="h-5 w-5 text-muted-foreground" />
                      <span className="font-semibold">
                        Dr. {appointment.doctor?.name}
                      </span>
                      {appointment.doctor?.specialization && (
                        <span className="text-sm text-muted-foreground">
                          - {appointment.doctor.specialization}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <div className="flex items-center space-x-1">
                        <Calendar className="h-4 w-4" />
                        <span>{format(new Date(appointment.appointmentDate), 'MMM dd, yyyy')}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Clock className="h-4 w-4" />
                        <span>{appointment.appointmentTime}</span>
                      </div>
                    </div>
                    {appointment.reason && (
                      <p className="text-sm">{appointment.reason}</p>
                    )}
                    {appointment.symptoms && (
                      <p className="text-sm text-muted-foreground">
                        Symptoms: {appointment.symptoms}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end space-y-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(appointment.status)}`}>
                      {appointment.status}
                    </span>
                    {appointment.status !== 'cancelled' && appointment.status !== 'completed' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCancel(appointment._id)}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};
