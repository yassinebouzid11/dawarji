
const FieldError = ({ text }: { text?: string }) =>
  text ? <p className="mt-1.5 text-xs text-red-600" role="alert">{text}</p> : null;

export default FieldError;
