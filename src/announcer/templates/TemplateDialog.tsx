import { useMemo, useState, type ReactNode } from "react";
import type { Language } from "../catalogue";
import { Dialog } from "../Dialogs";
import type { Block } from "../model";
import { StationField } from "./StationField";
import {
  austrianCallOptions,
  austrianRouteOptions,
  buildTemplate,
  defaultValues,
  delayOptions,
  noticeOptions,
  reasonOptions,
  sectionOptions,
  templates,
  trainOptions,
  usableTemplates,
  type Field,
  type Option,
  type TemplateId,
  type Values,
} from "./templates";
import "./templates.css";

interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly Option[];
  none?: string;
  onChange: (value: string) => void;
}

function SelectField({
  label,
  value,
  options,
  none,
  onChange,
}: SelectFieldProps) {
  return (
    <label>
      {label}
      <select
        value={value}
        onChange={({ target }) => {
          onChange(target.value);
        }}
      >
        {none !== undefined && <option value="">{none}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  type?: "text" | "time";
  onChange: (value: string) => void;
}

function TextField({ label, value, type = "text", onChange }: TextFieldProps) {
  return (
    <label>
      {label}
      <input
        type={type}
        inputMode={type === "text" ? "numeric" : undefined}
        autoComplete="off"
        maxLength={6}
        value={value}
        onChange={({ target }) => {
          onChange(target.value);
        }}
      />
    </label>
  );
}

const viaNames = ["Via (optional)", "Second via", "Third via"] as const;

type TextName = Exclude<keyof Values, "destination" | "vias">;
type Change = (changed: Partial<Values>) => void;

function fieldsOf(values: Values, change: Change): Record<Field, ReactNode> {
  const changeText = (name: TextName) => (value: string) => {
    change({ [name]: value });
  };
  return {
    train: (
      <div className="ab-template-row">
        <SelectField
          label="Kind of train"
          value={values.kind}
          options={trainOptions}
          onChange={changeText("kind")}
        />
        <TextField
          label="Train number"
          value={values.number}
          onChange={changeText("number")}
        />
      </div>
    ),
    destination: (
      <>
        <StationField
          label="Destination"
          choice={values.destination}
          onChange={(destination) => {
            change({ destination });
          }}
        />
        {values.vias.map((via, at) => (
          <StationField
            key={viaNames[at]}
            label={viaNames[at] ?? "Via"}
            choice={via}
            onChange={(choice) => {
              change({ vias: values.vias.with(at, choice) });
            }}
          />
        ))}
      </>
    ),
    platform: (
      <TextField
        label="Platform"
        value={values.platform}
        onChange={changeText("platform")}
      />
    ),
    newPlatform: (
      <TextField
        label="New platform"
        value={values.newPlatform}
        onChange={changeText("newPlatform")}
      />
    ),
    sections: (
      <SelectField
        label="First class in sections (optional)"
        value={values.sections}
        options={sectionOptions}
        none="Not announced"
        onChange={changeText("sections")}
      />
    ),
    time: (
      <TextField
        label="Departure time"
        type="time"
        value={values.time}
        onChange={changeText("time")}
      />
    ),
    delay: (
      <SelectField
        label="Delay"
        value={values.delay}
        options={delayOptions}
        onChange={changeText("delay")}
      />
    ),
    reason: (
      <SelectField
        label="Reason (optional)"
        value={values.reason}
        options={reasonOptions}
        none="No reason"
        onChange={changeText("reason")}
      />
    ),
    notice: (
      <>
        <SelectField
          label="Notice"
          value={values.notice}
          options={noticeOptions}
          onChange={changeText("notice")}
        />
        <p lang="de">
          {noticeOptions.find(({ value }) => value === values.notice)?.label}
        </p>
      </>
    ),
    austrianRoute: (
      <SelectField
        label="Route"
        value={values.austrianRoute}
        options={austrianRouteOptions}
        onChange={(austrianRoute) => {
          change({ austrianRoute, austrianCall: "0" });
        }}
      />
    ),
    austrianCall: (
      <SelectField
        label="Announcement"
        value={values.austrianCall}
        options={austrianCallOptions(values.austrianRoute)}
        onChange={changeText("austrianCall")}
      />
    ),
  };
}

interface TemplateDialogProps {
  language: Language;
  onBuild: (blocks: Block[]) => void;
  onHear: (blocks: Block[]) => void;
  onClose: () => void;
}

export function TemplateDialog({
  language,
  onBuild,
  onHear,
  onClose,
}: TemplateDialogProps) {
  const [template, setTemplate] = useState<TemplateId>(
    usableTemplates[0] ?? "arriving",
  );
  const [values, setValues] = useState(defaultValues);
  const built = useMemo(
    () => buildTemplate(template, values, language),
    [template, values, language],
  );
  const problem = "problem" in built ? built.problem : null;
  const fields = fieldsOf(values, (changed) => {
    setValues((before) => ({ ...before, ...changed }));
  });

  return (
    <Dialog title="Announcement from a template" onClose={onClose}>
      <form
        className="ab-template"
        onSubmit={(event) => {
          event.preventDefault();
          if ("blocks" in built) {
            onHear(built.blocks);
          }
        }}
      >
        <label>
          Template
          <select
            value={template}
            onChange={({ target }) => {
              const chosen = usableTemplates.find((id) => id === target.value);
              setTemplate(chosen ?? template);
            }}
          >
            {usableTemplates.map((id) => (
              <option key={id} value={id}>
                {templates[id].name}
              </option>
            ))}
          </select>
        </label>
        {templates[template].fields.map((field) => (
          <div key={field} className="ab-template-field">
            {fields[field]}
          </div>
        ))}
        {problem !== null && (
          <p className="ab-template-problem" role="status">
            {problem}
          </p>
        )}
        <div className="ab-dialog-buttons">
          <button
            type="submit"
            className="ab-button"
            disabled={problem !== null}
          >
            Listen
          </button>
          <button
            type="button"
            className="ab-button"
            disabled={problem !== null}
            onClick={() => {
              if ("blocks" in built) {
                onBuild(built.blocks);
              }
            }}
          >
            Turn into blocks
          </button>
          <button type="button" className="ab-button" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Dialog>
  );
}
