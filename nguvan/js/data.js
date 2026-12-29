/* =========================================================
   Ngữ liệu Đề 2, Đề 3 (từ file người dùng) và Đề 4 (mới tạo)
   Thang điểm: 5.0 điểm / đề (5 câu × 1.0 điểm)
   ========================================================= */

window.EXAMS_DATA = [
  {
    id: "de2",
    code: "Đề 2",
    topic: "Sức mạnh của tính kỷ luật",
    isNew: false,
    title: "I. PHẦN ĐỌC HIỂU (5.0 điểm)",
    paragraphs: [
      "(1) Một người trẻ nói: Tôi vốn quen sống ngẫu hứng, tôi muốn được tự do. Kỷ luật không cho cuộc sống của tôi điều gì... Kỷ luật chính là đôi cánh lớn nâng bạn bay lên cao và xa. Người lính trong quân đội được học từ những điều cơ bản nhất của kỷ luật như đi ngủ và thức dậy đúng giờ, ăn cơm đúng bữa, gấp quân trang đúng cách,... cho đến những kỷ luật cao hơn như tuyệt đối tuân thủ mệnh lệnh cấp trên, đoàn kết trong tập thể,... Tất cả những điều đó để hướng tới một mục đích cao hơn là thao trường đổ mồ hôi, chiến trường bớt đổ máu, là tất cả phục vụ vì nhân dân, vì đất nước. Đó là lý tưởng của họ.",
      "(2) Thành công đến cùng tính kỷ luật tạo dựng sự bền vững lâu dài. Kỷ luật là sự huấn luyện nghiêm khắc mang đến cho bạn rất nhiều thứ. Đó là niềm đam mê, sự quyết tâm, tinh thần không bỏ cuộc. Nó giúp bạn giữ vững cảm hứng hoàn thành ý tưởng ban đầu, can đảm thực hiện tới cùng. Không những vậy, kỷ luật còn là người thầy lớn hướng dẫn từng bước đi của bạn. Người thầy luôn đặt ra những thử thách rèn bản thân sống có nguyên tắc hơn, nhắc nhở bản thân từ mục đích ban đầu khi ra bước đi là gì. Kỷ luật không lấy đi của bạn thứ gì, nó đem đến cho bạn nhiều hơn những điều bạn tưởng."
    ],
    source: "(Dẫn theo nguồn https://www.ctgroupvietnam.com).",
    questions: [
      {
        num: 1,
        points: 1.0,
        prompt: "Cho biết vấn đề nghị luận được đề cập trong văn bản.",
        placeholder: "Nêu ngắn gọn vấn đề nghị luận chính của văn bản...",
        sampleAnswer: "Vai trò, ý nghĩa và sức mạnh của tính kỷ luật đối với sự trưởng thành và thành công bền vững của con người.",
        rubric: "Nêu đúng vấn đề nghị luận là vai trò/ý nghĩa/sức mạnh của tính kỷ luật đối với con người và thành công bền vững (1.0đ). Chỉ nêu chung chung 'kỷ luật' (0.5đ)."
      },
      {
        num: 2,
        points: 1.0,
        prompt: "Chỉ ra bằng chứng tiêu biểu thể hiện ý nghĩa của kỷ luật trong đoạn (1).",
        placeholder: "Trích dẫn bằng chứng tiêu biểu trong đoạn (1)...",
        sampleAnswer: "Người lính trong quân đội được học từ những điều cơ bản nhất của kỷ luật như đi ngủ và thức dậy đúng giờ, ăn cơm đúng bữa, gấp quân trang đúng cách,… cho đến những kỷ luật cao hơn như tuyệt đối tuân thủ mệnh lệnh cấp trên, đoàn kết trong tập thể,… Tất cả những điều đó để hướng tới một mục đích cao hơn là thao trường đổ mồ hôi, chiến trường bớt đổ máu, là tất cả phục vụ vì nhân dân, vì đất nước.",
        rubric: "Chỉ ra đúng bằng chứng người lính trong quân đội và các biểu hiện kỷ luật cơ bản đến cao hơn hướng tới lý tưởng phục vụ nhân dân, đất nước (1.0đ). Thiếu ý mục đích cao hơn hoặc trích sót một nửa (0.5đ–0.75đ)."
      },
      {
        num: 3,
        points: 1.0,
        prompt: "Xác định mục đích của tác giả khi viết văn bản này.",
        placeholder: "Gợi ý: Nêu rõ 2 ý — Khẳng định ... và Nhắc nhở ...",
        sampleAnswer: "- Khẳng định: Tác giả khẳng định giá trị của kỉ luật.\n- Nhắc nhở: Tác giả nhắc nhở người đọc cần ý thức được tính kỷ luật là người có lí tưởng cao đẹp.",
        rubric: "Đủ 2 vế: Khẳng định giá trị/vai trò của kỷ luật (0.5đ) và nhắc nhở người đọc ý thức rèn luyện kỷ luật/lí tưởng sống cao đẹp (0.5đ)."
      },
      {
        num: 4,
        points: 1.0,
        prompt: "Anh/Chị hãy lí giải mối liên hệ giữa luận đề với các luận điểm được triển khai trong văn bản.",
        placeholder: "Gợi ý: Nêu mối liên hệ chung và chỉ ra luận điểm ở mỗi đoạn...",
        sampleAnswer: "- Các luận điểm có mối quan hệ logic, bổ trợ chặt chẽ cho luận đề.\n- Luận đề được triển khai thành 2 luận điểm:\n  + Luận điểm 1: Kỷ luật là đôi cánh giúp con người bay xa và thực hiện lý tưởng (qua dẫn chứng người lính).\n  + Luận điểm 2: Kỷ luật là người thầy lớn huấn luyện sự quyết tâm, đam mê và giữ vững cảm hứng ban đầu.",
        rubric: "Nêu được mối quan hệ logic, bổ trợ chặt chẽ cho luận đề (0.25–0.5đ) và nêu đúng 2 luận điểm tương ứng với 2 đoạn (0.5–0.75đ)."
      },
      {
        num: 5,
        points: 1.0,
        prompt: "Bài học rút ra được từ văn bản trong hoạt động học tập của anh/chị.",
        placeholder: "Gợi ý: Trình bày rõ Nhận thức (...) và Hành động cụ thể (...)...",
        sampleAnswer: "- Nhận thức: Hiểu được tầm quan trọng của kỉ luật trong cuộc sống, trong một tổ chức, một tập thể với những quy định bắt buộc mà mình phải tuân thủ.\n- Hành động: Phải luôn kiên trì thực hiện để có thói quen và hình thành người có ý thức tổ chức kỉ luật tạo điều kiện cho sự phát triển của bản thân. Biết tôn trọng và học tập những tấm gương tốt về ý thức kỉ luật từ bạn bè, thầy cô hoặc trong sách vở mà bản thân tiếp nhận.",
        rubric: "Đủ 2 phần Nhận thức (0.5đ) và Hành động cụ thể, gắn với hoạt động học tập (0.5đ). Trả lời quá sơ sài hoặc chỉ có 1 ý thì trừ điểm tương ứng."
      }
    ]
  },
  {
    id: "de3",
    code: "Đề 3",
    topic: "Sức mạnh của óc sáng tạo",
    isNew: false,
    title: "I. PHẦN ĐỌC HIỂU (5.0 điểm)",
    paragraphs: [
      "(1) Cuộc sống của chúng ta không phải bao giờ cũng suôn sẻ, thuận buồm xuôi gió. Luôn luôn có những khó khăn, thách thức và những bài toán mới mà ta cần phải giải. Bài toán sau lại thường khó hơn bài toán trước. Giống như một người bơi trên biển, con sóng này vừa tràn qua, cơn sóng khác lại ập tới.",
      "(2) Nhưng may sao, trong ADN của mỗi con người, có một tố chất vô cùng tuyệt vời mà tạo hóa đã ban tặng, đó là óc sáng tạo. Chính óc sáng tạo đó đã giúp cho con người, trong những tình huống nguy nan nhất, lại luôn bật ra những giải pháp để vượt qua thách thức. Chính óc sáng tạo đó đã khiến cho con người có thể biến nguy thành cơ. Chính óc sáng tạo đó đã làm cho loài người bứt phá, tạo nên thế giới như chúng ta có ngày nay. Đó là bộ máy vô hình tạo ra sự mới mẻ, sự đột phá, những thứ chưa từng có, những nhu cầu chưa ai nghĩ tới."
    ],
    source: "(Trích Không có đỉnh quá cao, Phan Văn Trường và nhiều tác giả, NXB Trẻ, 2022, tr. 201)",
    questions: [
      {
        num: 1,
        points: 1.0,
        prompt: "Cho biết vấn đề nghị luận được đề cập trong văn bản.",
        placeholder: "Nêu ngắn gọn vấn đề nghị luận chính của văn bản...",
        sampleAnswer: "Vấn đề nghị luận của văn bản là vai trò và sức mạnh kỳ diệu của óc sáng tạo giúp con người vượt qua khó khăn, thách thức để bứt phá trong cuộc sống.",
        rubric: "Nêu đúng vấn đề nghị luận: vai trò/sức mạnh của óc sáng tạo giúp vượt qua khó khăn, thách thức và bứt phá (1.0đ)."
      },
      {
        num: 2,
        points: 1.0,
        prompt: "Chỉ ra bằng chứng tiêu biểu thể hiện ý nghĩa của óc sáng tạo trong đoạn (2).",
        placeholder: "Trích dẫn các ý/bằng chứng tiêu biểu từ đoạn (2)...",
        sampleAnswer: "- “...trong những tình huống nguy nan nhất, lại luôn bật ra những giải pháp để vượt qua thách thức.”\n- “...khiến cho con người có thể biến nguy thành cơ.”\n- “...làm cho loài người bứt phá, tạo nên thế giới như chúng ta có ngày nay.”",
        rubric: "Trích đúng 3 biểu hiện ý nghĩa nổi bật trong đoạn (2). Đủ 3 ý (1.0đ), 2 ý (0.75đ), 1 ý (0.5đ)."
      },
      {
        num: 3,
        points: 1.0,
        prompt: "Xác định mục đích của tác giả khi viết văn bản này.",
        placeholder: "Gợi ý: Nêu rõ 2 ý — Khẳng định ... và Nhắc nhở ...",
        sampleAnswer: "- Khẳng định: Giá trị của trí sáng tạo mà con người cần tận dụng.\n- Nhắc nhở: Tác giả nhắc nhở người đọc không nao núng trước khó khăn dồn dập trong cuộc sống, phải biết khai quật và phát huy năng lực sáng tạo của bản thân để giải quyết mọi bài toán thách thức.",
        rubric: "Đủ 2 vế: Khẳng định giá trị của trí/óc sáng tạo (0.5đ) và nhắc nhở người đọc không nao núng trước khó khăn, biết phát huy sáng tạo (0.5đ)."
      },
      {
        num: 4,
        points: 1.0,
        prompt: "Anh/Chị hãy lí giải mối liên hệ giữa luận đề với các luận điểm được triển khai trong văn bản.",
        placeholder: "Gợi ý: Nêu mối liên hệ logic và tóm tắt luận điểm đoạn 1, đoạn 2...",
        sampleAnswer: "- Các luận điểm có mối quan hệ logic, bổ trợ chặt chẽ cho luận đề.\n- Luận đề được triển khai thành 2 luận điểm:\n  + Luận điểm 1 (Đoạn 1): Thực tế cuộc sống luôn tràn ngập những sóng gió, khó khăn nối tiếp khó khăn.\n  + Luận điểm 2 (Đoạn 2): Sức mạnh của óc sáng tạo trong việc hóa giải thách thức và kiến tạo thế giới.",
        rubric: "Chỉ ra mối quan hệ logic, bổ trợ chặt chẽ (0.25–0.5đ) và nêu đúng 2 luận điểm của đoạn 1 và đoạn 2 (0.5–0.75đ)."
      },
      {
        num: 5,
        points: 1.0,
        prompt: "Từ nội dung văn bản, anh/chị hãy rút ra bài học có ý nghĩa đối với bản thân.",
        placeholder: "Gợi ý: Nêu rõ Nhận thức (...) và Hành động cụ thể (...)...",
        sampleAnswer: "- Nhận thức: Rằng cuộc sống luôn có khó khăn, thử thách nhưng óc sáng tạo là công cụ để vượt qua.\n- Hành động: Cần phải lạc quan, kiên trì và chủ động tìm giải pháp sáng tạo trong học tập và đời sống. Biết tận dụng khả năng sáng tạo của bản thân để giải quyết vấn đề, học hỏi và phát triển kĩ năng...",
        rubric: "Đủ 2 phần Nhận thức (0.5đ) và Hành động cụ thể, thiết thực cho bản thân (0.5đ)."
      }
    ]
  },
  {
    id: "de4",
    code: "Đề 4",
    topic: "Tinh thần tự học",
    isNew: true,
    title: "I. PHẦN ĐỌC HIỂU (5.0 điểm)",
    paragraphs: [
      "(1) Kiến thức trên ghế nhà trường dù phong phú đến đâu cũng chỉ là chiếc chìa khóa mở ra cánh cửa đầu tiên của tri thức. Thế giới hôm nay biến đổi từng ngày, những điều ta học hôm nay có thể sớm trở nên cũ kĩ nếu không biết tự bồi đắp thêm. Những người thành công hiếm khi dừng lại sau khi rời lớp học. Chính thói quen tự đọc sách, tự đặt câu hỏi và tự tìm lời giải mỗi ngày đã giúp họ đi xa hơn những giới hạn sẵn có. Một học sinh chủ động tra cứu tài liệu, mày mò giải bài khó trước khi hỏi thầy cô luôn hiểu sâu và nhớ lâu hơn người chỉ chờ sẵn đáp án.",
      "(2) Tự học không chỉ là cách tiếp thu kiến thức mới, mà còn là hành trình rèn luyện bản lĩnh độc lập. Khi tự mình đối mặt với một vấn đề hóc búa, bạn học được cách kiên nhẫn, tư duy phản biện và chịu trách nhiệm với lựa chọn của chính mình. Không ai có thể đi thay bạn trên con đường trưởng thành, và cũng không có ngôi trường nào dạy hết mọi điều bạn cần cho cuộc đời. Bởi vậy, biết cách tự học chính là hành trang bền vững nhất giúp mỗi người làm chủ tương lai của bản thân."
    ],
    source: "(Ngữ liệu biên soạn bổ sung phục vụ ôn tập)",
    questions: [
      {
        num: 1,
        points: 1.0,
        prompt: "Cho biết vấn đề nghị luận được đề cập trong văn bản.",
        placeholder: "Nêu ngắn gọn vấn đề nghị luận chính của văn bản...",
        sampleAnswer: "Vai trò, ý nghĩa của tinh thần tự học đối với việc tiếp thu tri thức và sự trưởng thành bền vững của mỗi người.",
        rubric: "Nêu đúng vấn đề nghị luận là vai trò/ý nghĩa của tinh thần tự học đối với tri thức và sự trưởng thành/làm chủ tương lai (1.0đ)."
      },
      {
        num: 2,
        points: 1.0,
        prompt: "Chỉ ra bằng chứng tiêu biểu thể hiện ý nghĩa của tinh thần tự học trong đoạn (1).",
        placeholder: "Trích dẫn bằng chứng tiêu biểu trong đoạn (1)...",
        sampleAnswer: "- “Những người thành công hiếm khi dừng lại sau khi rời lớp học. Chính thói quen tự đọc sách, tự đặt câu hỏi và tự tìm lời giải mỗi ngày đã giúp họ đi xa hơn những giới hạn sẵn có.”\n- “Một học sinh chủ động tra cứu tài liệu, mày mò giải bài khó trước khi hỏi thầy cô luôn hiểu sâu và nhớ lâu hơn người chỉ chờ sẵn đáp án.”",
        rubric: "Chỉ ra đúng bằng chứng về người thành công (tự đọc sách, đặt câu hỏi, tìm lời giải) và/hoặc người học sinh chủ động tra cứu tài liệu, mày mò giải bài khó (1.0đ). Thiếu 1 trong 2 ý (0.5–0.75đ)."
      },
      {
        num: 3,
        points: 1.0,
        prompt: "Xác định mục đích của tác giả khi viết văn bản này.",
        placeholder: "Gợi ý: Nêu rõ 2 ý — Khẳng định ... và Nhắc nhở ...",
        sampleAnswer: "- Khẳng định: Giá trị to lớn của tinh thần tự học trong một thế giới luôn biến đổi.\n- Nhắc nhở: Tác giả nhắc nhở người đọc không nên ỷ lại vào kiến thức trên lớp hay chờ sẵn đáp án, mà phải chủ động rèn luyện thói quen tự học để làm chủ tương lai.",
        rubric: "Đủ 2 vế: Khẳng định giá trị của tinh thần tự học (0.5đ) và nhắc nhở người đọc chủ động rèn luyện tự học, không ỷ lại (0.5đ)."
      },
      {
        num: 4,
        points: 1.0,
        prompt: "Anh/Chị hãy lí giải mối liên hệ giữa luận đề với các luận điểm được triển khai trong văn bản.",
        placeholder: "Gợi ý: Nêu mối liên hệ logic và tóm tắt luận điểm đoạn 1, đoạn 2...",
        sampleAnswer: "- Các luận điểm có mối quan hệ logic, bổ trợ chặt chẽ cho luận đề (khẳng định vai trò của tinh thần tự học).\n- Luận đề được triển khai thành 2 luận điểm:\n  + Luận điểm 1 (Đoạn 1): Tự học là chìa khóa giúp con người vượt qua giới hạn kiến thức ở trường học để tiếp thu sâu và thích ứng với sự đổi thay của thế giới.\n  + Luận điểm 2 (Đoạn 2): Tự học rèn luyện bản lĩnh độc lập (kiên nhẫn, tư duy phản biện, tinh thần trách nhiệm), trở thành hành trang bền vững giúp làm chủ tương lai.",
        rubric: "Nêu được mối quan hệ logic, bổ trợ chặt chẽ (0.25–0.5đ) và nêu đúng 2 luận điểm ứng với đoạn 1 và đoạn 2 (0.5–0.75đ)."
      },
      {
        num: 5,
        points: 1.0,
        prompt: "Từ nội dung văn bản, anh/chị hãy rút ra bài học có ý nghĩa đối với bản thân trong việc học tập.",
        placeholder: "Gợi ý: Trình bày rõ Nhận thức (...) và Hành động cụ thể (...)...",
        sampleAnswer: "- Nhận thức: Hiểu được rằng kiến thức ở trường chỉ là nền tảng ban đầu; tự học mới là yếu tố quyết định giúp mình tiến bộ lâu dài và tự lập.\n- Hành động: Chủ động dành thời gian tự tìm tài liệu, tự giải bài tập khó trước khi nhờ hỗ trợ; rèn thói quen đọc sách, ghi chú và đặt câu hỏi; không học vẹt hay chép sẵn lời giải, biết kiên trì trước những nội dung mới và khó.",
        rubric: "Đủ 2 phần Nhận thức (0.5đ) và Hành động cụ thể gắn với việc học tập (0.5đ)."
      }
    ]
  }
];
