"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import type { BookProps } from "../../../types/books.type";
import { Button, message, Result, Select } from "antd";
import { cn } from "@/libs/cn";
import GlobalLoading from "@/components/GlobalLoading";
import { BookWithWishlist } from "@/types/wishlist.type";
import CardBook from "./CardBook";
import useDeviceType from "@/hooks/useDeviceType";
import FadeUpWrapper from "../FadeUpWrapper";
import useBooks, { FilterBooksSort } from "@/hooks/useBooks";
import ModalCategoryProps from "./ModalCategoryPref";
import { useAuth } from "@/hooks/useAuth";
import { CategoryProps } from "@/types/category.types";
import { UserProperties } from "@/types/user.type";
import { useRouter } from "next/navigation";
interface BookTypes {
  titleSection?: string;
  dataBooks?: BookProps[];
  dataCategory?: CategoryProps[];
  dataWishlist?: BookWithWishlist[];
  dataUser?: UserProperties;
  fetchBooks?: any;
  isSpace?: boolean;
  isSeeAll?: boolean;
  isCategory?: boolean;
  isGenre?: boolean;
  isDisplayFilter?: boolean;
  isDisplayOnlyAvailbleStock?: boolean;
  isDisplayStockable?: boolean;
  isSearch?: boolean;
  isShowLoadMore?: boolean;
  total?: number;
  isBasedCategory?: boolean;
}

const ListBook: React.FC<BookTypes> = ({
  titleSection,
  dataBooks,
  fetchBooks,
  dataCategory,
  isSpace = false,
  isSeeAll = true,
  isCategory = false,
  isGenre = false,
  isDisplayFilter = false,
  isSearch = false,
  isShowLoadMore = false,
  isBasedCategory = false,
  dataUser,
  // total,
}) => {
  const isMobile = useDeviceType();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const router = useRouter();
  const auth = useAuth();
  const {
    handleLoadMore,
    hasMore,
    isPending,
    loadingMore,
    sort,
    sortStock,
    updateFilters,
    updateFilterStock,
  } = useBooks({ dataBooks });

  return (
    <>
      {isMobile ? (
        <>
          {/* Mobile */}
          <div className="mt-3 pt-2 bg-gray-100 rounded-md">
            <div className="flex justify-between pl-3 pt-2 flex-col">
              <h4 className="font-semibold tracking-wider text-[13px] text-center px-2">
                {titleSection}
              </h4>

              {isSeeAll && (
                <h4 className="text-gray-500 font-normal mr-2 tracking-normal text-[11px] ">
                  See All
                </h4>
              )}

              {isDisplayFilter && (
                <div className="flex gap-2 text-[11px] justify-center tracking-wider w-full mt-3">
                  <Select
                    className="ml-[50px]"
                    loading={isPending}
                    size="small"
                    placeholder="Filter Stock"
                    style={{ height: 30, maxWidth: 125, minWidth: 120 }}
                    value={sortStock}
                    options={[
                      { value: "all_stock", label: "All Stock" },
                      {
                        value: "only_available",
                        label: "Stock Available Only",
                      },
                    ]}
                    onChange={(value: FilterBooksSort) =>
                      updateFilterStock(value)
                    }
                  />

                  <Select
                    style={{ height: 30, maxWidth: 125, minWidth: 120 }}
                    size="small"
                    className="w-full sm:w-auto"
                    value={sort}
                    placeholder={"Filter"}
                    options={[
                      {
                        value: "newest_saved",
                        label: "Newest",
                      },
                      {
                        value: "oldest_saved",
                        label: "Oldest",
                      },
                      {
                        value: "price_asc",
                        label: "Lowest Price",
                      },
                      {
                        value: "price_desc",
                        label: "Highest Price",
                      },
                    ]}
                    onChange={(value: FilterBooksSort) => updateFilters(value)}
                  />
                </div>
              )}
            </div>

            <div className="flex gap-3 flex-wrap justify-center rounded-md p-4">
              {dataBooks && dataBooks.length !== 0 ? (
                <>
                  {isCategory || isGenre ? (
                    <>
                      {dataBooks && dataBooks.length > 0 ? (
                        dataBooks.map((item, index) => (
                          <FadeUpWrapper delay={index * 100} key={item.id}>
                            <CardBook
                              title={item?.title}
                              id={item.id}
                              price={item?.price}
                              author={item?.author}
                              categoryId={item?.categoryId}
                              book_type={item?.book_type}
                              book_cover={
                                item?.book_cover || "/images/no-image.png"
                              }
                              description={item?.description}
                              status={item?.status}
                              genres={item?.genres}
                              images={item?.images}
                              stats={item.stats}
                              wishlistUsers={item.wishlistUsers}
                              fetchBooks={fetchBooks}
                              quantity={item?.quantity}
                            />
                          </FadeUpWrapper>
                        ))
                      ) : (
                        <Result
                          status="404"
                          title="Book not found"
                          subTitle={
                            isCategory
                              ? "There are no books available in this category."
                              : isGenre
                                ? "There are no books available in this genre."
                                : "There are no books related"
                          }
                          extra={
                            isBasedCategory && (
                              <Button
                                type="primary"
                                onClick={() => {
                                  if (!auth?.accessToken) {
                                    message.info("You must login first!.");
                                    router.push("/auth/login");
                                    return;
                                  } else {
                                    setIsOpen(true);
                                  }
                                }}
                              >
                                Add category preference
                              </Button>
                            )
                          }
                        />
                      )}
                    </>
                  ) : (
                    <>
                      {dataBooks?.map((item, index) => (
                        <FadeUpWrapper delay={index * 100} key={item.id}>
                          <CardBook
                            key={item?.id}
                            title={item?.title}
                            id={item.id}
                            price={item?.price}
                            author={item?.author}
                            categoryId={item?.categoryId}
                            book_type={item?.book_type}
                            book_cover={
                              item?.book_cover || "/images/no-image.png"
                            }
                            description={item?.description}
                            status={item?.status}
                            genres={item?.genres}
                            images={item?.images}
                            stats={item.stats}
                            wishlistUsers={item.wishlistUsers}
                            fetchBooks={fetchBooks}
                            quantity={item?.quantity}
                          />
                        </FadeUpWrapper>
                      ))}
                    </>
                  )}
                </>
              ) : (
                <Result
                  status="404"
                  title="Book not found"
                  subTitle={
                    isCategory
                      ? "There are no books available in this category."
                      : isGenre
                        ? "There are no books available in this genre."
                        : "There are no books related"
                  }
                  extra={
                    isBasedCategory && (
                      <Button
                        type="primary"
                        onClick={() => {
                          if (!auth?.accessToken) {
                            message.info("You must login first!.");
                            router.push("/auth/login");
                            return;
                          } else {
                            setIsOpen(true);
                          }
                        }}
                      >
                        Add category preference
                      </Button>
                    )
                  }
                />
              )}
            </div>
            {hasMore && isShowLoadMore && dataBooks?.length! > 0 && (
              <div className="flex items-center justify-center pb-5">
                <Button loading={loadingMore} onClick={handleLoadMore}>
                  Load More
                </Button>
              </div>
            )}
          </div>

          {isSpace && <div className="p-10"></div>}
        </>
      ) : (
        <>
          {/* Desktop */}
          {dataBooks!?.length > 0 ? (
            <>
              <div
                className={`mt-10 pt-4 rounded-md ${cn(
                  isCategory || isGenre || isSearch ? "bg-gray-50" : "bg-white",
                )}`}
              >
                <div className="flex justify-between">
                  <div>
                    <TitleList>{titleSection}</TitleList>
                  </div>

                  {isDisplayFilter && (
                    <div className=" flex gap-2.5 mr-[50px]">
                      <Select
                        className="ml-[50px]"
                        loading={isPending}
                        placeholder="Filter Stock"
                        style={{ minWidth: 150 }}
                        value={sortStock}
                        options={[
                          { value: "all_stock", label: "All Stock" },
                          {
                            value: "only_available",
                            label: "Stock Available Only",
                          },
                        ]}
                        onChange={(value: FilterBooksSort) =>
                          updateFilterStock(value)
                        }
                      />
                      <Select
                        loading={isPending}
                        style={{ minWidth: 140 }}
                        value={sort}
                        placeholder={"Filter"}
                        options={[
                          {
                            value: "newest_saved",
                            label: "Newest",
                          },
                          {
                            value: "oldest_saved",
                            label: "Oldest",
                          },
                          {
                            value: "price_asc",
                            label: "Lowest Price",
                          },
                          {
                            value: "price_desc",
                            label: "Highest Price",
                          },
                        ]}
                        onChange={(value: FilterBooksSort) =>
                          updateFilters(value)
                        }
                      />
                    </div>
                  )}
                </div>
                <Suspense fallback={<GlobalLoading />}>
                  <ListBookWrapper
                    className={`flex flex-wrap gap-5 justify-center ${
                      isCategory || isGenre || isSearch ? "!pt-5 !pb-10" : ""
                    }`}
                  >
                    {dataBooks && dataBooks.length > 0 ? (
                      dataBooks.map((item, index) => (
                        <FadeUpWrapper delay={index * 100} key={item.id}>
                          <CardBook
                            title={item.title}
                            id={item.id}
                            price={item.price}
                            author={item.author}
                            categoryId={item.categoryId}
                            book_type={item.book_type}
                            book_cover={
                              item.book_cover || "/images/no-image.png"
                            }
                            description={item.description}
                            status={item.status}
                            genres={item.genres}
                            images={item.images}
                            stats={item.stats}
                            wishlistUsers={item.wishlistUsers}
                            fetchBooks={fetchBooks}
                            quantity={item.quantity}
                          />
                        </FadeUpWrapper>
                      ))
                    ) : (
                      <Result
                        status="404"
                        title="Book not found"
                        subTitle={
                          isCategory
                            ? "There are no books available in this category."
                            : isGenre
                              ? "There are no books available in this genre."
                              : "There are no books related to your search."
                        }
                        extra={
                          isBasedCategory && (
                            <Button
                              type="primary"
                              onClick={() => {
                                if (!auth?.accessToken) {
                                  message.info("You must login first!.");
                                  router.push("/auth/login");
                                  return;
                                } else {
                                  setIsOpen(true);
                                }
                              }}
                            >
                              Add category preference
                            </Button>
                          )
                        }
                      />
                    )}
                  </ListBookWrapper>

                  {/* LOAD MORE  */}
                  {hasMore && isShowLoadMore && dataBooks?.length! > 0 && (
                    <div className="flex items-center justify-center pb-5">
                      <Button loading={loadingMore} onClick={handleLoadMore}>
                        Load More
                      </Button>
                    </div>
                  )}
                </Suspense>
              </div>
            </>
          ) : (
            <>
              <div className={`mt-10 pt-4 rounded-md `}>
                <TitleList>{titleSection}</TitleList>
                <Result
                  status="404"
                  title="Book not found"
                  subTitle={
                    isCategory
                      ? "There are no books available in this category."
                      : isGenre
                        ? "There are no books available in this genre."
                        : "There are no books related"
                  }
                  extra={
                    isBasedCategory && (
                      <Button
                        type="primary"
                        onClick={() => {
                          if (!auth?.accessToken) {
                            message.info("You must login first!.");
                            router.push("/auth/login");
                            return;
                          } else {
                            setIsOpen(true);
                          }
                        }}
                      >
                        Add category preference
                      </Button>
                    )
                  }
                />
              </div>
            </>
          )}
        </>
      )}

      <ModalCategoryProps
        open={isOpen}
        footer={false}
        onCancel={() => setIsOpen(false)}
        setIsOpen={setIsOpen}
        dataCategory={dataCategory}
        dataUser={dataUser}
      />
    </>
  );
};

export default ListBook;

export const TitleList = styled.h4`
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 2px;
  text-align: start;
  margin-bottom: 10px;
  margin-left: 50px;
`;

const ListBookWrapper = styled.div`
  padding: 5px;
  margin: 0rem 2rem;
`;
