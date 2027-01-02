import { useEffect, useRef, useState, type FormEvent } from "react";

export function useCalculation<T>(calculate: () => Promise<T>) {
  const formRef = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setResult(null);
    if (!formRef.current?.checkValidity()) {
      setLoading(false);
      return;
    }

    let current = true;
    setLoading(true);
    calculate()
      .then(data => {
        if (current) setResult(data);
      })
      .catch(error => {
        if (current) console.error("Calculation failed", error);
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    return () => {
      current = false;
    };
  }, [calculate, revision]);

  function handleCalculate(event: FormEvent) {
    event.preventDefault();
    setRevision(value => value + 1);
  }

  return { formRef, result, loading, handleCalculate };
}
