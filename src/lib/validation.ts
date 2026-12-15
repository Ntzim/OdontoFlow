import { z } from "zod";
import { isValidCpf, onlyDigits } from "@/lib/format";

export const passwordRule = z
  .string({ error: "Crie uma senha." })
  .min(10, "Use pelo menos 10 caracteres.")
  .regex(/[a-zA-Z]/, "Inclua letras.")
  .regex(/\d/, "Inclua ao menos um número.");

export const optionalText = (max = 500) => z.string().max(max, `Máximo de ${max} caracteres.`).optional();

export const optionalCpf = z
  .string()
  .optional()
  .refine((v) => !v || isValidCpf(v), "CPF inválido.")
  .transform((v) => (v ? onlyDigits(v) : undefined));

export const optionalPhone = z
  .string()
  .optional()
  .refine((v) => !v || [10, 11].includes(onlyDigits(v).length), "Telefone com DDD (10 ou 11 dígitos).")
  .transform((v) => (v ? onlyDigits(v) : undefined));

export const optionalEmail = z.string().email("E-mail inválido.").optional();

export const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
  .optional();

export const optionalCep = z
  .string()
  .optional()
  .refine((v) => !v || onlyDigits(v).length === 8, "CEP com 8 dígitos.")
  .transform((v) => (v ? onlyDigits(v) : undefined));

export const UF = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"] as const;
