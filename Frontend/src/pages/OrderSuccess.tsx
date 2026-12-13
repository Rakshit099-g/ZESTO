const OrderSuccess = () => {
    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center text-red-700 shadow-xl">
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-green-700 text-5xl text-white">
                    ✓
                </div>

                <h1 className="mb-6 text-2xl font-bold text-black">Payment successful</h1>

                <a
                    href="/"
                    className="block rounded-lg border-2 border-red-700 bg-red-700 py-3 font-semibold text-white"
                >
                    Order more
                </a>
                <a
                    href="/order"
                    className="mt-2.5 block rounded-lg border-2 border-red-700 py-3 font-semibold text-red-700"
                >
                    View orders
                </a>
            </div>
        </div>
    );
};

export default OrderSuccess;