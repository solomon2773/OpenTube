import { useEffect, useRef } from "preact/hooks";
import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";

export interface CurveData {
  x: number[];
  series: { label: string; values: (number | null)[] }[];
}

const PALETTE = [
  "#e6a23c", "#4fa3e0", "#67c23a", "#e05c5c", "#b07ce8",
  "#3ac2b4", "#e0844f", "#8fa3b8", "#d6c94f", "#e05ca8",
];

export function CurveChart(props: { data: CurveData; xLabel: string; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const plot = useRef<uPlot | null>(null);
  const seriesCount = useRef(0);

  useEffect(() => {
    const { data } = props;
    const aligned: uPlot.AlignedData = [data.x, ...data.series.map((s) => s.values)] as uPlot.AlignedData;

    if (!plot.current || seriesCount.current !== data.series.length) {
      plot.current?.destroy();
      seriesCount.current = data.series.length;
      const opts: uPlot.Options = {
        width: el.current?.offsetWidth ?? 640,
        height: props.height ?? 320,
        scales: { x: { time: false } },
        legend: { show: data.series.length <= 12 },
        axes: [
          { label: props.xLabel, stroke: "#aab4c0", grid: { stroke: "#2a3038" }, ticks: { stroke: "#2a3038" } },
          { label: "Ia (mA)", stroke: "#aab4c0", grid: { stroke: "#2a3038" }, ticks: { stroke: "#2a3038" } },
        ],
        series: [
          {},
          ...data.series.map((s, i) => ({
            label: s.label,
            stroke: PALETTE[i % PALETTE.length],
            width: 1.5,
            points: { show: false },
          })),
        ],
      };
      if (el.current) plot.current = new uPlot(opts, aligned, el.current);
    } else {
      plot.current.setData(aligned);
    }
  }, [props.data]);

  useEffect(() => {
    const onResize = () => {
      if (plot.current && el.current) plot.current.setSize({ width: el.current.offsetWidth, height: props.height ?? 320 });
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      plot.current?.destroy();
      plot.current = null;
    };
  }, []);

  return <div class="chart" ref={el} />;
}
