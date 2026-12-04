"use client";
import { UserProperties } from "@/types/user.type";
import { Form, Input } from "antd";
import { useEffect } from "react";
import AppButton from "../AppButton";

type FieldKey = "fullName" | "username" | "email" | "password";

export type AccountFormValues = Partial<UserProperties> & {
  oldPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
};

type AccountFormProps = {
  activeKey: FieldKey;
  loading: boolean;
  onSubmit: (values: AccountFormValues) => void;
  dataUser?: UserProperties;
};

const fieldMap = {
  fullName: { label: "Full Name", name: "fullName" },
  username: { label: "Username", name: "username" },
  email: { label: "Email", name: "email" },
} as const;

const AccountForm = ({
  activeKey,
  onSubmit,
  dataUser,
  loading,
}: AccountFormProps) => {
  const [form] = Form.useForm<AccountFormValues>();

  // isi nilai awal HANYA saat field yang diedit berganti,
  // jangan set seluruh dataUser (ada hash password, dan nimpa ketikan user)
  useEffect(() => {
    form.resetFields();
    if (activeKey !== "password") {
      form.setFieldsValue({ [activeKey]: dataUser?.[activeKey] });
    }
  }, [activeKey, form]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Form form={form} layout="vertical" onFinish={onSubmit} autoComplete="off">
      {activeKey === "password" ? (
        <>
          <Form.Item
            label="Old Password"
            name="oldPassword"
            rules={[{ required: true, message: "Old password is required" }]}
          >
            <Input.Password
              variant="filled"
              style={{ height: 50 }}
              disabled={loading}
              placeholder="Input Old Password"
            />
          </Form.Item>

          <Form.Item
            label="New Password"
            name="newPassword"
            rules={[
              { required: true, message: "New password is required" },
              { min: 6, message: "Minimum 6 characters" },
              {
                pattern: /^(?=.*[A-Za-z])(?=.*\d).{6,}$/,
                message: "Must contain letters and numbers",
              },
            ]}
          >
            <Input.Password
              variant="filled"
              style={{ height: 50 }}
              disabled={loading}
              placeholder="Input New Password"
            />
          </Form.Item>

          <Form.Item
            label="Confirm Password"
            name="confirmPassword"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Confirm password is required" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value)
                    return Promise.resolve();
                  return Promise.reject(
                    new Error("Password confirmation does not match"),
                  );
                },
              }),
            ]}
          >
            <Input.Password
              variant="filled"
              style={{ height: 50 }}
              disabled={loading}
              placeholder="Confirm New Password"
            />
          </Form.Item>
        </>
      ) : (
        <Form.Item
          label={fieldMap[activeKey].label}
          name={fieldMap[activeKey].name}
          rules={[
            {
              required: true,
              whitespace: true,
              message: `${fieldMap[activeKey].label} is required`,
            },
            ...(activeKey === "email"
              ? [{ type: "email" as const, message: "Invalid email" }]
              : []),
          ]}
        >
          <Input
            variant="filled"
            disabled={loading}
            style={{ height: 50 }}
            placeholder={`Input New ${fieldMap[activeKey].label}`}
          />
        </Form.Item>
      )}

      {/* Save di DALAM form, jadi memicu validasi + onFinish */}
      <AppButton
        className="w-full"
        style={{ height: 40 }}
        label="Save"
        customColor="primary"
        loading={loading}
        onClick={() => form.submit()}
      />
    </Form>
  );
};

export default AccountForm;
