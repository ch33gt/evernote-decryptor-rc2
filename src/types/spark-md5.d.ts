declare module 'spark-md5' {
	class SparkMD5ArrayBuffer {
		append(data: ArrayBuffer): void;
		end(raw: true): string;
		end(raw?: false): string;
	}

	const SparkMD5: {
		ArrayBuffer: {
			new (): SparkMD5ArrayBuffer;
			hash(data: ArrayBuffer, raw: true): string;
			hash(data: ArrayBuffer, raw?: false): string;
		};
	};

	export default SparkMD5;
}
