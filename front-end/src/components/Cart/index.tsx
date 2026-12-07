"use client";
import {
  Button,
  Card,
  Checkbox,
  Divider,
  message,
  Modal,
  Result,
  Spin,
} from "antd";
import { useEffect, useState } from "react";
import { MdDelete } from "react-icons/md";
import styled from "styled-components";
import { cn } from "@/libs/cn";
import { BookProps } from "@/types/books.type";
import CartItem from "./CartItem";
import type { CheckboxChangeEvent } from "antd/es/checkbox";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import myAxios from "@/libs/myAxios";
import { ErrorHandler } from "@/helpers/handleError";
import { ArrowLeftOutlined } from "@ant-design/icons";
import useGlobalLoadingBar from "@/hooks/useGlobalLoadingBar";
import { useMounted } from "@/hooks/useMounted";
import GlobalLoading from "../GlobalLoading";
interface PropTypes {
  books: BookProps[];
}

export interface PropCheck {
  id: string;
  idCart: string;
  bookTitle?: string;
}

const CartIndex = ({ books }: PropTypes) => {
  const auth = useAuth();

  const quantityBooksRecord = books?.reduce(
    (acc, item) => {
      if (item?.usercart?.id && typeof item?.usercart?.quantity === "number") {
        acc[item?.usercart?.id] = item?.usercart.quantity;
      }
      return acc;
    },
    {} as Record<string, number>,
  );
  console.log("Books cart: ", books);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [checkedAll, setCheckedAll] = useState<boolean>(false);
  const [isChecked, setIsChecked] = useState<PropCheck[]>([]);
  const [checkedIds, setCheckedIds] = useState<Array<string>>([]);
  const [quantity, setQuantity] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [quantities, setQuantities] = useState<Record<string, number>>(
    quantityBooksRecord ?? {},
  );
  const { handlePushRoute } = useGlobalLoadingBar();
  const [isChange, setIsChange] = useState<boolean>(false);

  const router = useRouter();
  useEffect(() => {
    if (auth.loading) return;
    if (!auth.accessToken) {
      message.info("You must login first!!!");
      handlePushRoute("/auth/login");
    }
  }, [auth.loading, auth.accessToken]);

  useEffect(() => {
    if (isChecked.length === books?.length) {
      setCheckedAll(true);
    } else {
      setCheckedAll(false);
    }
  }, [isChecked]);

  const mappinCheckedbook = isChecked.map((item: PropCheck) => item.id);

  const isCheckedBooks = books?.filter((item: BookProps) =>
    mappinCheckedbook.includes(item.id as string),
  );

  const handleCheckAll = (e: CheckboxChangeEvent) => {
    if (!books?.length) return;
    // router.refresh();
    const checked = e.target.checked;
    setCheckedAll(checked);

    if (checked) {
      const allBooks =
        books?.map((book) => ({
          id: book?.id as string,
          bookTitle: book.title,
          idCart: book?.usercart?.id as string,
        })) ?? [];

      setIsChecked(allBooks);
    } else {
      setIsChecked([]);
    }
  };

  const isCheckedIds = isChecked.map((item) => item.idCart);
  useEffect(() => {
    setCheckedIds(isCheckedIds);
  }, [isChecked]);

  const handleBulkDelete = async (ids: Array<string>) => {
    if (ids.length === 0) {
      return message.error("Select at least one book to remove!.");
    }
    try {
      setIsLoading(true);

      await myAxios.delete("/cart/bulk-remove", { data: { ids: ids } });
      if (ids.length === 1) {
        message.success("Success delete book from cart.");
      } else if (ids.length === isCheckedBooks.length) {
        message.success("Success delete all books from cart.");
      } else if (ids.length > 1) {
        message.success("Success delete books from cart.");
      }
    } catch (error) {
      ErrorHandler(error);
    } finally {
      setIsOpen(false);
      setIsLoading(false);
      router.refresh();
    }
  };
  // Simpan ke localStorage setiap kali isChecked berubah
  useEffect(() => {
    localStorage.setItem("checkedBooks", JSON.stringify(isChecked));
  }, [isChecked]);

  // Ambil dari localStorage saat pertama kali render
  useEffect(() => {
    const savedChecked = localStorage.getItem("checkedBooks");
    if (savedChecked) {
      setIsChecked(JSON.parse(savedChecked));
    }
  }, []);

  useEffect(() => {
    const savedChecked = localStorage.getItem("checkedBooks");
    if (savedChecked) {
      const parsed = JSON.parse(savedChecked);
      setIsChecked(parsed);

      // kalau jumlah yang dicentang sama dengan jumlah buku
      if (parsed.length > 0 && parsed.length === books?.length) {
        setCheckedAll(true);
      } else {
        setCheckedAll(false);
      }
    }
  }, [books]);

  const totalQuantity: number = (isCheckedBooks ?? []).reduce(
    (acc: number, item: BookProps) => acc + Number(item.usercart?.quantity),
    0,
  );

  const handleBulkCheckout = async () => {
    if (isCheckedBooks.length === 0) {
      return message.error("Select at least one book to checkout!.");
    }
    try {
      setIsLoading(true);

      const res = await myAxios.post<{ redirect_url: string; token: string }>(
        "/midtrans/bulk-checkout",
        { books: isCheckedBooks },
      );

      console.log("Data sended: ", res.data);

      if (res) {
        // handlePushRoute(res.data?.redirect_url);
        window?.snap?.pay(res.data.token); // untuk menampilkan pop-up payment dari midtrans
      }

      // message.info("checkout success you'll be redirect to midtrans payment");
    } catch (error) {
      ErrorHandler(error);
    } finally {
      setIsLoading(false);
    }
  };

  const mounted = useMounted();

  if (!mounted) return <GlobalLoading />;
  return (
    <div>
      {/* Navbar Cart */}
      <div className="py-5 px-4 bg-white shadow-sm flex fixed left-0 z-50 top-0 w-full justify-between items-center sm:hidden">
        <div className="flex gap-4 items-center">
          <ArrowLeftOutlined onClick={() => router.back()} />
          <h4 className="font-semibold tracking-wider">
            My Cart ({books.length})
          </h4>
        </div>

        {books.length !== 0 && (
          <p className="mr-2" onClick={() => setIsChange((prev) => !prev)}>
            {isChange ? "Completed" : "Change"}
          </p>
        )}
      </div>

      {books.length === 0 ? (
        <div className="p-4 w-full h-full">
          <div className="flex items-center justify-center h-screen w-full flex-col gap-3">
            <Result
              status={404}
              className="cart-result"
              title={"Looks like you haven’t added anything to your cart yet."}
              extra={
                <Button type="primary" onClick={() => handlePushRoute("/")}>
                  Let's Shop First
                </Button>
              }
            />
          </div>
        </div>
      ) : (
        <main className="mx-auto w-full max-w-6xl px-4 pb-32 pt-20 sm:px-6 sm:pb-12 sm:pt-10">
          {/* Heading (di mobile sudah ada navbar, jadi disembunyikan) */}
          <div className="mb-6 hidden sm:block">
            <p className="text-sm text-gray-500">Belanjaan Anda</p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900">Keranjang</h1>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* List */}
            <div className="flex flex-col gap-3">
              {/* Toolbar (di mobile "Select All" sudah ada di footer) */}
              <div className="hidden items-center justify-between rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm sm:flex">
                <div className="flex items-center gap-3">
                  <Checkbox checked={checkedAll} onChange={handleCheckAll} />
                  <span className="text-sm font-medium text-gray-700">
                    Pilih semua ({isCheckedBooks?.length ?? 0})
                  </span>
                </div>
                {checkedAll && (
                  <Button
                    icon={<MdDelete />}
                    onClick={() => setIsOpen(true)}
                    danger
                  >
                    Hapus
                  </Button>
                )}
              </div>

              {books.map((item) => (
                <CartItem
                  key={item.id}
                  book={item}
                  isChecked={isChecked}
                  setIsChecked={setIsChecked}
                  quantity={quantity}
                  setQuantity={setQuantity}
                  quantities={quantities}
                  setQuantities={setQuantities}
                  loadingCheck={isLoading}
                  setLoadingCheck={setIsLoading}
                />
              ))}
            </div>

            {/* Summary */}
            <aside className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm lg:sticky lg:top-24">
              <h2 className="text-base font-semibold text-gray-900">
                Ringkasan belanja
              </h2>
              <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
                <span>Jumlah item ({totalQuantity})</span>
                <strong className="font-semibold text-gray-900">
                  Rp
                  {(isCheckedBooks ?? [])
                    .reduce(
                      (acc, item) =>
                        acc +
                        Number(item.price || 0) *
                          Number(item.usercart?.quantity ?? 0),
                      0,
                    )
                    .toLocaleString("id-ID")}
                </strong>
              </div>
              <Divider className="!my-4" />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">
                  Subtotal
                </span>
                <strong className="text-lg font-bold text-gray-900">
                  Rp
                  {(isCheckedBooks ?? [])
                    .reduce(
                      (acc, item) =>
                        acc +
                        Number(item.price || 0) *
                          Number(item.usercart?.quantity ?? 0),
                      0,
                    )
                    .toLocaleString("id-ID")}
                </strong>
              </div>
              <Button
                type="primary"
                size="large"
                block
                onClick={handleBulkCheckout}
                loading={isLoading}
                disabled={isCheckedBooks.length === 0}
                className="!mt-5 !font-semibold"
              >
                Checkout
              </Button>
            </aside>
          </div>
        </main>
      )}

      {/* Footer Cart Mobile */}
      <div className="sm:hidden flex w-full px-4 py-4 justify-between base-blue fixed shadow-md bottom-0 left-0">
        <div className="flex items-center gap-2">
          <Checkbox checked={checkedAll} onChange={handleCheckAll} />
          <p className="text-sm">Select All</p>
        </div>

        <div className="flex items-center gap-1 text-sm">
          {!isChange && (
            <p>
              {" "}
              Rp
              {isCheckedBooks
                ?.reduce(
                  (acc, item) =>
                    acc +
                    Number(item?.price || 0) * Number(item?.usercart?.quantity),
                  0,
                )
                .toLocaleString("id-ID")}
            </p>
          )}

          {isChange ? (
            <button
              className="bg-red-500 px-4 !active:bg-blue-300 text-white rounded-md w-full border-none  py-2 font-bold hover:red-blue-300"
              onClick={() => {
                if (isCheckedBooks.length === 0) {
                  return message.error("Select at least one book to remove!.");
                }
                setIsOpen(true);
              }}
            >
              Delete
            </button>
          ) : (
            <button
              onClick={() => handleBulkCheckout()}
              disabled={isCheckedBooks.length === 0}
              className="bg-blue-500 !active:bg-blue-300 text-white rounded-md w-full border-none px-2 py-2 font-bold hover:bg-blue-300"
            >
              {isLoading ? (
                <Spin size="small" />
              ) : (
                <>Checkout {`(${totalQuantity})`}</>
              )}
            </button>
          )}
        </div>
      </div>

      <Modal
        open={isOpen}
        onCancel={() => {
          setIsOpen(false);
        }}
        onOk={() => handleBulkDelete(checkedIds)}
        title={<h1 className="flex justify-center p-2">Remove from cart</h1>}
        closable
        centered={true}
        closeIcon={false}
        // loading={loading}
        confirmLoading={isLoading}
        children={
          <span className="flex justify-center">
            Are you sure want to delete these book from cart?
          </span>
        }
      />
    </div>
  );
};

export default CartIndex;
