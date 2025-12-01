import { Connection, Keypair, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

export async function sendTransaction(
  connection: Connection,
  transaction: Transaction,
  signer: Keypair,
  additionalSigners: Keypair[] = []
): Promise<string> {
  transaction.feePayer = signer.publicKey;
  transaction.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
  const allSigners = [signer, ...additionalSigners];
  return sendAndConfirmTransaction(connection, transaction, allSigners, {
    commitment: "confirmed",
  });
}
