import {
  Col,
  Dropdown,
  Image,
  Menu,
  message,
  Modal,
  Row,
  Space,
  Tag,
  Typography,
} from "antd";
import {
  CheckCircleOutlined,
  DeleteOutlined,
  EyeOutlined,
  MoreOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import AppTable from "../../components/AppTable";
import { useNavigate, useSearchParams } from "react-router-dom";
import myAxios from "../../helper/myAxios";
import { useEffect, useState } from "react";
import { ErrorHandler } from "../../helper/handleError";
import {
  TransactionProps,
  TransactionStatus,
  transactionStatusStyle,
} from "../../types/transaction.type";
import DefaultImage from "../../assets/images/default-img.png";
import HeaderPage from "../../components/HeaderPage";
import AppButton from "../../components/AppButton";
import AppInput from "../../components/AppInput";
import AppSelect from "../../components/AppSelect";
import DetailItem from "../../components/DetailItem";
import { styled } from "styled-components";

const TransactionIndex = () => {
  const [dataTransactions, setDataTransactions] = useState<TransactionProps[]>(
    [],
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalItems, setTotalItems] = useState(0);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<TransactionStatus | null>(
    null,
  );
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [filteredData, setFilteredData] = useState<TransactionProps[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [selectedDeleteId, setSelectedDeleteId] = useState<string>("");

  const [isDetailModalOpen, setIsDetailModalOpen] = useState<boolean>(false);
  const [detailData, setDetailData] = useState<TransactionProps | undefined>(
    undefined,
  );

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] =
    useState<boolean>(false);

  const updateParams = (
    updates: Record<string, string | number | undefined | null | boolean>,
  ) => {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);

      Object.entries(updates).forEach(([key, value]) => {
        if (value !== undefined) {
          params.set(key, String(value));
        } else {
          params.delete(key);
        }
      });

      return params;
    });
  };

  const fetchTransactions = async (
    page: number,
    limit: number,
    search?: string,
    status?: TransactionStatus | null,
  ) => {
    try {
      setLoading(true);
      const res = await myAxios.get("/transactions", {
        params: { page, limit, title: search, status },
      });

      console.log("Res trans: ", res.data);

      setDataTransactions(res.data.results);
      setTotalItems(res.data.total);
    } catch (error) {
      ErrorHandler(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    fetchTransactions(page, limit, debouncedSearch, filterStatus);

    updateParams({ page, limit, debouncedSearch, status: filterStatus });
  }, [page, limit, debouncedSearch, filterStatus, searchParams]);

  useEffect(() => {
    if (debouncedSearch) {
      const filtered = dataTransactions.filter((item: TransactionProps) =>
        item.order_number
          ?.toLowerCase()
          .includes(debouncedSearch.toLowerCase()),
      );
      setFilteredData(filtered);
    } else {
      setFilteredData(dataTransactions);
    }
  }, [debouncedSearch, dataTransactions]);

  const handleDelete = async () => {
    try {
      setLoading(true);
      await myAxios.delete(`/transactions/${selectedDeleteId}`);

      message.success("Successfully delete transaction");
    } catch (error) {
      ErrorHandler(error);
    } finally {
      await fetchTransactions(page, limit);
      setIsDeleteModalOpen(false);
      setSelectedDeleteId("");
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    try {
      setLoading(true);
      await myAxios.delete("/transactions", {
        data: { ids: selectedRowKeys as string[] },
      });

      message.success(
        `Successfully delete ${selectedRowKeys.length} transaction(s)`,
      );
    } catch (error) {
      ErrorHandler(error);
    } finally {
      await fetchTransactions(page, limit);
      setIsBulkDeleteModalOpen(false);
      setSelectedRowKeys([]);
      setLoading(false);
    }
  };

  const handleModalOpen = (id: string) => {
    setIsDeleteModalOpen(true);
    setSelectedDeleteId(id);
  };

  const handleDetailOpen = (record: TransactionProps) => {
    setDetailData(record);
    setIsDetailModalOpen(true);
  };

  const rowSelection = {
    selectedRowKeys,
    onChange: (newSelectedRowKeys: React.Key[]) => {
      setSelectedRowKeys(newSelectedRowKeys);
    },
  };

  const transactionColumns: ColumnsType<TransactionProps> = [
    {
      title: "No",
      dataIndex: "no",
      key: "no",
      width: 50,
      render: (_, record: TransactionProps, index: number) => {
        return (page - 1) * limit + index + 1;
      },
    },
    {
      title: "Image",
      dataIndex: "book",
      key: "book",
      width: 100,
      render: (_: any, record: TransactionProps) => {
        const src = record.book?.images?.[0]?.imageUrl || DefaultImage;

        return (
          <div
            style={{
              width: "80px",
              height: "80px",
              overflow: "hidden",
              border: "2px solid gray",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Image
              src={src}
              alt={record.book?.title || "Default Image"}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          </div>
        );
      },
    },
    {
      title: "Order Number",
      dataIndex: "order_number",
      key: "order_number",
      width: 150,
      render: (text: string) => <span className="font-medium">{text}</span>,
    },
    {
      title: "Book Title",
      dataIndex: "book",
      key: "bookTitle",
      render: (_: any, record: TransactionProps) => (
        <span className="font-medium">{record.book?.title || "-"}</span>
      ),
    },
    {
      title: "User ID",
      dataIndex: "userId",
      key: "userId",
      width: 120,
      render: (text: string) => <span>{text}</span>,
    },
    {
      title: "Quantity",
      dataIndex: "quantity",
      key: "quantity",
      width: 80,
      render: (text: number) => <span>{text}</span>,
    },
    {
      title: "Price",
      dataIndex: "priceAtPurchases",
      key: "priceAtPurchases",
      width: 120,
      render: (price: number) => `Rp ${Number(price).toLocaleString("id-ID")}`,
    },
    {
      title: "Payment Status",
      dataIndex: "paymentStatus",
      key: "paymentStatus",
      width: 120,
      render: (_: any, record: TransactionProps) => {
        return (
          <p
            className={`inline-block px-4! py-1 rounded-xl font-semibold ${
              transactionStatusStyle[
                detailData?.paymentStatus?.toLowerCase() as TransactionStatus
              ] ?? transactionStatusStyle[""]
            }`}
          >
            {detailData?.paymentStatus}
          </p>
        );
      },
    },
    {
      title: "Purchase Date",
      dataIndex: "purchaseDate",
      key: "purchaseDate",
      width: 130,
      render: (value: string) => dayjs(value).format("YYYY-MM-DD HH:mm"),
    },
    {
      title: "Action",
      key: "action",
      width: 120,
      fixed: "right",
      render: (_: any, record: TransactionProps) => {
        const menu = (
          <Menu
            items={[
              {
                key: "detail",
                label: "Detail",
                icon: <EyeOutlined />,
                onClick: () => handleDetailOpen(record),
              },
              {
                key: "delete",
                label: "Delete",
                icon: <DeleteOutlined />,
                onClick: () => handleModalOpen(record.id as string),
                danger: true,
              },
            ]}
          />
        );
        return (
          <Dropdown trigger={["click"]} overlay={menu}>
            <MoreOutlined style={{ fontSize: 20, cursor: "pointer" }} />
          </Dropdown>
        );
      },
    },
  ];

  const { Text } = Typography;

  return (
    <>
      <HeaderPage
        title="Transactions"
        breadcrumb="Home / Transaction"
        rightAction={
          <>
            <Space>
              {selectedRowKeys.length > 0 ? (
                <AppButton
                  customColor="danger"
                  label={`Delete ${selectedRowKeys.length} Selected`}
                  onClick={() => setIsBulkDeleteModalOpen(true)}
                />
              ) : null}
            </Space>
          </>
        }
      />

      <Row justify="space-between">
        <Col>
          <AppInput
            icon={<SearchOutlined />}
            placeholder="Search by order number"
            onChange={(e) => {
              setSearch(e.target.value);
              setDebouncedSearch(e.target.value);
            }}
          />
        </Col>
        <Col className="flex items-center gap-2">
          <AppSelect
            placeholder="Filter By Status"
            value={filterStatus}
            style={{ minWidth: 130 }}
            loading={loading}
            options={[
              { label: "All", value: null },
              { label: "Pending", value: "pending" },
              { label: "Paid", value: "paid" },
              { label: "Canceled", value: "canceled" },
            ]}
            onChange={(value) => setFilterStatus(value)}
          />
        </Col>
      </Row>

      <AppTable
        style={{ marginTop: 20 }}
        columns={transactionColumns}
        dataSource={filteredData}
        loading={loading}
        rowKey="id"
        rowSelection={rowSelection}
        pagination={{
          current: page,
          pageSize: limit,
          total: totalItems,
          onChange: (newPage, newPageSize) => {
            setPage(newPage);
            setLimit(newPageSize);
          },
          position: ["bottomLeft"],
          style: {},
        }}
      />

      <Modal
        title="Delete Transaction"
        children="Are you sure want to delete this transaction?"
        open={isDeleteModalOpen}
        okText="Yes"
        cancelText="No"
        confirmLoading={loading}
        onCancel={() => setIsDeleteModalOpen(false)}
        onOk={() => handleDelete()}
      />

      <Modal
        title="Delete Selected Transactions"
        children={
          <>
            <Text>
              Are you sure want to delete {selectedRowKeys.length} selected
              transaction(s)?
            </Text>
          </>
        }
        open={isBulkDeleteModalOpen}
        okText="Yes"
        cancelText="No"
        confirmLoading={loading}
        onCancel={() => setIsBulkDeleteModalOpen(false)}
        onOk={() => handleBulkDelete()}
      />

      <Modal
        title="Transaction Detail"
        open={isDetailModalOpen}
        okText="Close"
        cancelText={null}
        width={600}
        footer={[
          <AppButton
            key="close"
            customColor="primary"
            label="Close"
            onClick={() => setIsDetailModalOpen(false)}
          />,
        ]}
        onCancel={() => setIsDetailModalOpen(false)}
      >
        {detailData && (
          <div
            style={{ display: "flex", flexDirection: "column", gap: "20px" }}
          >
            <DetailItem label="Order Number" value={detailData.order_number} />
            <GridContainer>
              <DetailItem
                label="Book Title"
                value={detailData.book?.title || "-"}
              />
              <DetailItem
                label="Full Name"
                value={detailData.user?.fullName || "-"}
              />
              <DetailItem
                label="Username"
                value={detailData.user?.username || "-"}
              />
              <DetailItem label="Email" value={detailData.user?.email || "-"} />
              <DetailItem
                label="Quantity"
                value={String(detailData.quantity)}
              />
              <DetailItem
                label="Price"
                value={`Rp ${Number(detailData.priceAtPurchases).toLocaleString("id-ID")}`}
              />
              <DetailItem
                label="Payment Status"
                value={
                  <p
                    className={`inline-block px-4! py-1 rounded-xl font-semibold ${
                      transactionStatusStyle[
                        detailData?.paymentStatus?.toLowerCase() as TransactionStatus
                      ] ?? transactionStatusStyle[""]
                    }`}
                  >
                    {detailData?.paymentStatus}
                  </p>
                }
              />
              <DetailItem label="Order ID" value={detailData.orderId} />
              <DetailItem
                label="Order Group ID"
                value={detailData.orderGroupId}
              />
              <DetailItem
                label="Purchase Date"
                value={dayjs(detailData.purchaseDate).format(
                  "YYYY-MM-DD HH:mm",
                )}
              />
              <DetailItem
                label="Expiry Time"
                value={detailData.expiry_time || "-"}
              />
            </GridContainer>
          </div>
        )}
      </Modal>
    </>
  );
};

export default TransactionIndex;

const GridContainer = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, auto));
  gap: 16px;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
`;
