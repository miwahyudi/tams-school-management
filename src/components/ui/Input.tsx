import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    helperText,
    error,
    required,
    leftAdornment,
    rightAdornment,
    className,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const helperId = `${inputId}-helper`;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-800"
        >
          {label}
          {required && <span className="text-red-700 ml-0.5">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {leftAdornment && (
          <span className="absolute left-3 text-slate-400 pointer-events-none flex items-center">
            {leftAdornment}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={cn(
            'w-full h-10 rounded-md bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400',
            'border transition-colors duration-150',
            'focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 focus:border-[#1E3A8A]',
            'disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed',
            error ? 'border-red-600 focus:border-red-600 focus:ring-red-600/20' : 'border-slate-300',
            leftAdornment ? 'pl-9' : '',
            rightAdornment ? 'pr-9' : '',
            className
          )}
          {...props}
        />
        {rightAdornment && (
          <span className="absolute right-3 text-slate-400 flex items-center">
            {rightAdornment}
          </span>
        )}
      </div>
      {error ? (
        <p id={errorId} className="text-xs text-red-700">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={helperId} className="text-xs text-slate-500">
            {helperText}
          </p>
        )
      )}
    </div>
  );
});
