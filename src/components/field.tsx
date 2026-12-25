type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  hint?: string;
  errors?: string[];
};

export function Field({ label, name, hint, errors, ...input }: Props) {
  const note = errors?.join(" ") ?? hint;
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        aria-invalid={errors ? true : undefined}
        aria-describedby={note ? `${name}-note` : undefined}
        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 focus:outline-2 focus:outline-navy aria-invalid:border-red-600"
        {...input}
      />
      {note && (
        <p id={`${name}-note`} className={`mt-1 text-sm ${errors ? "text-red-700" : "text-slate-600"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {message}
    </p>
  );
}
