// Renders a single inline error line under a form field. Renders nothing when
// no error is set, so the caller can just drop it below every input.
const FieldError = ({ text }: { text?: string }) =>
  text ? <p className="mt-1.5 text-xs text-red-600" role="alert">{text}</p> : null;

export default FieldError;
