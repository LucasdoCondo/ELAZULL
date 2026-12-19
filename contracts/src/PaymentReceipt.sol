// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/**
 * @title PaymentReceipt
 * @notice On-chain verifiable receipt for Elazull payments. Emits a receipt
 * with NO personal data (threat SC-03): only ids and hashes.
 * Access control: only the authorized operator may issue receipts (SC-01).
 * No external calls in the write path: reentrancy is not applicable (SC-02).
 */
contract PaymentReceipt {
    address public immutable operator;

    error NotOperator();
    error EmptyInvoiceId();

    event ReceiptIssued(
        bytes32 indexed invoiceId,
        bytes32 indexed zecTxidHash,
        uint128 amountZecBaseUnits,
        string currencyTarget,
        uint64 issuedAt
    );

    struct Receipt {
        bytes32 zecTxidHash;
        uint128 amountZecBaseUnits;
        string currencyTarget;
        uint64 issuedAt;
    }

    mapping(bytes32 => Receipt) public receipts;
    mapping(bytes32 => bool) public issued;

    constructor(address operator_) {
        require(operator_ != address(0), "operator required");
        operator = operator_;
    }

    modifier onlyOperator() {
        if (msg.sender != operator) revert NotOperator();
        _;
    }

    function issueReceipt(
        bytes32 invoiceId,
        bytes32 zecTxidHash,
        uint128 amountZecBaseUnits,
        string calldata currencyTarget
    ) external onlyOperator {
        if (invoiceId == bytes32(0)) revert EmptyInvoiceId();
        require(!issued[invoiceId], "already issued");
        issued[invoiceId] = true;
        receipts[invoiceId] = Receipt(zecTxidHash, amountZecBaseUnits, currencyTarget, uint64(block.timestamp));
        emit ReceiptIssued(invoiceId, zecTxidHash, amountZecBaseUnits, currencyTarget, uint64(block.timestamp));
    }

    function verifyReceipt(
        bytes32 invoiceId,
        bytes32 expectedTxidHash,
        uint128 expectedAmount
    ) external view returns (bool) {
        Receipt memory r = receipts[invoiceId];
        return issued[invoiceId] && r.zecTxidHash == expectedTxidHash && r.amountZecBaseUnits == expectedAmount;
    }
}
