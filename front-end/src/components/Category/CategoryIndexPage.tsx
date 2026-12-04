"use client";
import { CategoryProps } from "@/types/category.types";
import ListCategory from "../Home/components/ListCategory";
import useDeviceType from "@/hooks/useDeviceType";

interface PropTypes {
  dataCategories: CategoryProps[];
}

const CategoryIndexPage = ({ dataCategories }: PropTypes) => {
  const isMobile = useDeviceType();

  return (
    <main
      className="vivlio-category-page"
      style={{
        minHeight: "70vh",
        padding: isMobile ? "24px 16px 64px" : "64px 24px 96px",
      }}
    >
      <div className="vivlio-category-page__head">
        <p>Temukan koleksi</p>
        <h1>Semua kategori</h1>
      </div>
      <ListCategory isDisplayAll={true} dataCategories={dataCategories} />
    </main>
  );
};

export default CategoryIndexPage;
