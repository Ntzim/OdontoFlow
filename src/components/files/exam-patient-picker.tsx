import { PatientPicker } from "@/components/patient-picker";
import { buttonClass } from "@/components/ui";

/** Formulário GET simples: escolhe o paciente e volta para a página com ?paciente=id. */
export function ExamPatientPicker() {
  return (
    <form className="space-y-3">
      <PatientPicker name="paciente" />
      <button className={buttonClass("secundario")}>Continuar</button>
    </form>
  );
}
