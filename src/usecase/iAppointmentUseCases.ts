import type { Appointment } from "@/model/entities/appointment";
import type { Professional } from "@/model/entities/professional";

export type MyAppointments = {
  /** Confirmados que ainda vão acontecer, do mais próximo ao mais distante. */
  upcoming: Appointment[];
  /** Passados, concluídos e cancelados, do mais recente ao mais antigo. */
  history: Appointment[];
};

export type BookingForm = {
  barbershopId: string;
  serviceId: string;
  professionalId: string | null;
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:mm" */
  time: string | null;
};

export interface IAppointmentUseCases {
  /** Profissionais com quem quem está logado pode agendar: o barbeiro não marca horário com ele mesmo. */
  bookableProfessionals(professionals: Professional[]): Professional[];
  listMyAppointments(now?: Date): Promise<MyAppointments>;
  getNextAppointment(now?: Date): Promise<Appointment | null>;
  /** Horários livres; no dia de hoje, só os que ainda não passaram. */
  getAvailableSlots(
    barbershopId: string,
    professionalId: string,
    serviceId: string,
    date: string,
    now?: Date,
  ): Promise<string[]>;
  book(form: BookingForm, now?: Date): Promise<Appointment>;
  reschedule(appointment: Appointment, date: string, time: string | null, now?: Date): Promise<Appointment>;
  cancel(appointmentId: string): Promise<void>;
  /** O barbeiro sugeriu outro horário: aceitar confirma no horário sugerido. */
  acceptProposal(appointment: Appointment): Promise<void>;
  /** Recusar a sugestão cancela o pedido. */
  rejectProposal(appointment: Appointment): Promise<void>;
}
