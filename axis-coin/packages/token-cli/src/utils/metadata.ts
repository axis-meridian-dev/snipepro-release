import { Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import {
  PROGRAM_ID as METADATA_PROGRAM_ID,
  DataV2,
  createCreateMetadataAccountV3Instruction,
  createUpdateMetadataAccountV2Instruction,
} from "@metaplex-foundation/mpl-token-metadata";
import { sendTransaction } from "./transaction";

export interface MetadataParams {
  connection: Connection;
  payer: Keypair;
  mintAuthority: PublicKey;
  mint: PublicKey;
  name?: string;
  symbol?: string;
  uri?: string;
}

export async function upsertMetadata(params: MetadataParams): Promise<void> {
  const { connection, payer, mintAuthority, mint, name, symbol, uri } = params;
  if (!name && !symbol && !uri) {
    return;
  }

  const metadataPda = PublicKey.findProgramAddressSync(
    [Buffer.from("metadata"), METADATA_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    METADATA_PROGRAM_ID
  )[0];

  const accountInfo = await connection.getAccountInfo(metadataPda);
  const data: DataV2 = {
    name: name ?? "",
    symbol: symbol ?? "",
    uri: uri ?? "",
    sellerFeeBasisPoints: 0,
    creators: null,
    collection: null,
    uses: null,
  };

  const transaction = new Transaction();
  if (accountInfo) {
    transaction.add(
      createUpdateMetadataAccountV2Instruction(
        {
          metadata: metadataPda,
          updateAuthority: payer.publicKey,
        },
        {
          updateMetadataAccountArgsV2: {
            data,
            updateAuthority: payer.publicKey,
            primarySaleHappened: null,
            isMutable: true,
          },
        }
      )
    );
  } else {
    transaction.add(
      createCreateMetadataAccountV3Instruction(
        {
          metadata: metadataPda,
          mint,
          mintAuthority,
          payer: payer.publicKey,
          updateAuthority: payer.publicKey,
        },
        {
          data,
          isMutable: true,
          collectionDetails: null,
        }
      )
    );
  }

  await sendTransaction(connection, transaction, payer);
}
